import { db } from "./db";
import { BUSINESS, siteUrl } from "./business";
import { decodeVin, findVinInText } from "./vin";
import { alertStaff, sendText } from "./sms";
import { refreshDraft } from "./ai";
import { formatPhone, normalizePhone } from "./phone";
import { rcInboundSince, ringCentralConfigured } from "./ringcentral";
import { stopFollowups } from "./followups";
import { newLeadRef } from "./leads";
import { mentionsWebsite, needsInboundLead, stockNosIn } from "./inbound-rules";
import { queueConnectEvent } from "./connect";

// Carrier keywords (same list RingCentral uses)
const STOP = /^\s*(stop|stopall|unsubscribe|cancel|end|quit)\s*[.!]?\s*$/i;
const START = /^\s*(start|unstop|subscribe|resume|continue)\s*[.!]?\s*$/i;
const HELP = /^\s*(help|info)\s*[.!?]?\s*$/i;

/**
 * Stores an incoming customer text, handles STOP / START / HELP, and ends the automatic
 * follow-ups (a customer who replies is talking to a person now).
 * Returns the conversation and whether staff should get a draft reply.
 */
// Direct texts already looked at and ignored (so the every-minute RingCentral check doesn't log them again)
const ignored = (globalThis as unknown as { __jgIgnored?: Set<string> }).__jgIgnored ??= new Set<string>();

/**
 * A website customer: someone with a lead, or whom staff have texted from the inbox. Everyone else who texts the
 * number directly (without the website's "Hi Junkyard Used Parts, " greeting) is not a lead and is ignored entirely.
 */
export async function isWebsiteCustomer(phone: string) {
  const convo = await db.conversation.findUnique({ where: { phone }, select: { id: true } });
  if (!convo) return false;
  if (await db.lead.findFirst({ where: { conversationId: convo.id }, select: { id: true } })) return true;
  return !!(await db.message.findFirst({ where: { conversationId: convo.id, direction: "out", author: "staff" }, select: { id: true } }));
}

export async function recordInbound(from: string, body: string, providerId: string | null) {
  if (providerId && (await db.message.findFirst({ where: { providerId } }))) return { convo: null, needsReply: false }; // duplicate webhook
  if (providerId && ignored.has(providerId)) return { convo: null, needsReply: false };

  // Texts straight to the number (not from the website) are not leads: not stored, no alert, no AI draft.
  if (!mentionsWebsite(body) && !(await isWebsiteCustomer(from))) {
    if (providerId) ignored.add(providerId);
    console.log(`[inbound] ignored a direct text from ${formatPhone(from)} (not from the website)`);
    return { convo: null, needsReply: false };
  }

  const vin = findVinInText(body);
  const decoded = vin ? await decodeVin(vin).catch(() => null) : null;

  const convo = await db.conversation.upsert({
    where: { phone: from },
    create: { phone: from, vin, vehicle: decoded?.summary ?? null, unread: true },
    update: { unread: true, lastMessageAt: new Date(), ...(vin ? { vin } : {}), ...(decoded ? { vehicle: decoded.summary } : {}) },
  });
  await db.message.create({
    data: { conversationId: convo.id, direction: "in", author: "customer", kind: "inbound", body, status: "received", providerId },
  });

  if (STOP.test(body)) {
    await stopFollowups(convo.id, "customer replied STOP");
    // Carriers expect one confirmation; RingCentral leaves it to the app.
    await sendText({
      conversationId: convo.id, to: from, author: "auto", kind: "optout",
      body: `${BUSINESS.name}: you're unsubscribed and won't get more texts from us. Reply START to opt back in.`,
    });
    await db.conversation.update({ where: { id: convo.id }, data: { optedOut: true, aiDraft: null, aiDraftNote: null, aiDraftParts: null } });
    return { convo, needsReply: false };
  }
  if (START.test(body)) {
    await db.conversation.update({ where: { id: convo.id }, data: { optedOut: false } });
    await sendText({ conversationId: convo.id, to: from, author: "auto", kind: "optin", body: `${BUSINESS.name}: you're subscribed again. Reply STOP to opt out.` });
    return { convo, needsReply: false };
  }
  if (HELP.test(body)) {
    await sendText({
      conversationId: convo.id, to: from, author: "auto", kind: "help",
      body: `${BUSINESS.name} parts quotes. Call ${BUSINESS.phoneDisplay} or email ${BUSINESS.email}. Msg & data rates may apply. Reply STOP to opt out.`,
    });
    return { convo, needsReply: false };
  }

  await stopFollowups(convo.id, "customer replied");
  await ensureInboundLead(convo, body).catch((e) => console.error("[inbound] could not create lead from text", e));
  return { convo, needsReply: !convo.optedOut };
}

/**
 * A text sent from the website (it carries the "Hi Junkyard Used Parts, " greeting or a JU- Stock No.) becomes a lead,
 * so it reaches Connect, gets assigned and the reply timer starts. Texts typed straight to the number never do. Not when the conversation already has an open lead (the text is part of that lead),
 * or a lead was won in the last 7 days (post-sale chatter). An old lost/won lead texting again = new lead.
 * Returns the new lead id, or null.
 */
export async function ensureInboundLead(convo: { id: string; phone: string; name: string | null; vin: string | null; vehicle: string | null; partType?: string | null }, body: string) {
  const leads = await db.lead.findMany({ where: { conversationId: convo.id }, select: { status: true, closedAt: true, updatedAt: true } });
  if (!mentionsWebsite(body)) return null; // only texts sent from the website become leads
  if (!needsInboundLead(leads)) return null;

  const stockNo = stockNosIn(body)[0] ?? null;
  const part = stockNo ? await db.part.findUnique({ where: { stockNo }, select: { partType: true } }) : null;
  const lead = await db.lead.create({
    data: {
      ref: await newLeadRef(),
      name: convo.name || formatPhone(convo.phone),
      phone: convo.phone,
      vin: convo.vin,
      vehicle: convo.vehicle,
      partType: convo.partType ?? part?.partType ?? null,
      stockNo,
      notes: body.slice(0, 2000),
      contactPrefs: "text",
      smsConsent: false, // texting us isn't marketing consent
      sourcePage: "inbound text",
      source: { placement: "inbound_text" },
      conversationId: convo.id,
    },
  });
  console.log(`[inbound] new lead ${lead.ref} from a text by ${formatPhone(convo.phone)}`);
  await queueConnectEvent("lead.created", lead.id, { intake: { kind: "inbound_text", message: body } });
  return lead.id;
}

/** Draft a reply and alert staff for a text recordInbound just stored. */
export async function afterInbound(conversationId: string, from: string, text: string) {
  await refreshDraft(conversationId).catch((e) => console.error("draft failed", e));
  // Named up front: the quoted text below is cut short.
  const stockNos = stockNosIn(text);
  await alertStaff(`Text from ${formatPhone(from)}${stockNos.length ? ` about Stock No. ${stockNos.slice(0, 3).join(", ")}` : ""}: "${text.slice(0, 80)}" ${siteUrl()}/admin/inbox?c=${conversationId}`);
}

const KEYWORD = /^\s*(stop|stopall|unsubscribe|cancel|end|quit|start|unstop|subscribe|resume|continue|help|info)\s*[.!?]?\s*$/i;

/**
 * Safety net: any conversation with a website text (greeting / JU- ref) in the last `days` and NO lead at all gets
 * one (same as a new text). Catches texts stored before this existed, or if creating the lead failed. Runs every minute (1 day) and
 * once at start-up (7 days) from src/instrumentation.ts. Returns how many leads it created.
 */
export async function sweepTextsWithoutLead(days = 1) {
  const since = new Date(Date.now() - days * 86400_000);
  const convos = await db.conversation.findMany({
    where: { leads: { none: {} }, messages: { some: { direction: "in", author: "customer", createdAt: { gte: since } } } },
    include: { messages: { where: { direction: "in", author: "customer" }, orderBy: { createdAt: "asc" }, take: 20 } },
    take: 50,
  });
  let made = 0;
  for (const c of convos) {
    const body = c.messages.map((m) => m.body.trim()).filter((t) => t && !KEYWORD.test(t)).join("\n").slice(0, 2000);
    if (body && mentionsWebsite(body) && (await ensureInboundLead(c, body))) made++;
  }
  if (made) console.log(`[inbound] safety net: ${made} lead(s) created for texts that had none`);
  return made;
}

/**
 * One-time clean-up (2026-11-24): for a few hours every text became a lead. Removes those leads when the text
 * wasn't from the website and nobody worked them (still new, no staff text, no Connect note, no follow-up); Connect gets
 * lead.deleted. The conversation and its messages stay. Safe to run on every start-up.
 */
export async function removeDirectTextLeads() {
  // Connect's round-robin assigns every new lead and syncs that back, so an assignee alone doesn't mean anyone
  // worked it: what counts is a staff text, a Connect note, a follow-up date or a status change.
  const leads = await db.lead.findMany({
    where: { sourcePage: "inbound text", status: "new", firstReplyAt: null, followUpAt: null, saleCents: null, createdAt: { gte: new Date("2026-11-23T18:30:00Z") } },
    select: { id: true, ref: true, phone: true, notes: true, createdAt: true, conversationId: true },
  });
  let removed = 0;
  for (const l of leads) {
    if (mentionsWebsite(l.notes ?? "")) continue;
    const worked = l.conversationId
      ? await db.message.findFirst({
          where: { conversationId: l.conversationId, createdAt: { gte: l.createdAt }, OR: [{ direction: "out", author: "staff" }, { body: { contains: "[connect:" } }] },
          select: { id: true },
        })
      : null;
    if (worked) continue;
    await queueConnectEvent("lead.deleted", l.id);
    await db.lead.delete({ where: { id: l.id } });
    console.log(`[inbound] removed direct-text lead ${l.ref} (${formatPhone(l.phone)}): not from the website`);
    removed++;
  }
  return removed;
}

const LOOKBACK = 24 * 3600_000;
const WEBHOOK_HEAD_START = 90_000; // give the webhook first go, so the two can't store one text twice

/**
 * Backstop for the webhook: picks up any incoming text RingCentral didn't deliver to us.
 * Texts already stored are skipped by recordInbound. Runs every minute (src/instrumentation.ts).
 */
export async function pollInbound() {
  if (!ringCentralConfigured()) return 0;
  const now = Date.now();
  const records = await rcInboundSince(new Date(now - LOOKBACK));
  let added = 0;
  for (const m of [...records].reverse()) {
    const text = (m.subject || "").trim();
    const raw = m.from?.phoneNumber;
    if (!text || !raw || raw === process.env.RINGCENTRAL_FROM_NUMBER) continue;
    if (m.creationTime && now - new Date(m.creationTime).getTime() < WEBHOOK_HEAD_START) continue;
    const from = normalizePhone(raw) || raw;
    const { convo, needsReply } = await recordInbound(from, text, String(m.id));
    if (!convo) continue;
    added++;
    if (needsReply) await afterInbound(convo.id, from, text);
  }
  return added;
}

// Shared on globalThis: the timers and the admin page load this code separately
type InboundHealth = { webhook?: string; webhookError?: string; pollError?: string; polledAt?: string };
const store = globalThis as unknown as { __jgInbound?: InboundHealth };
export const inboundHealth = (): InboundHealth => store.__jgInbound ?? {};
export const noteInbound = (patch: InboundHealth) => {
  store.__jgInbound = { ...store.__jgInbound, ...patch };
};
