import { after, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { normalizePhone, formatPhone } from "@/lib/phone";
import { cleanVin, decodeVin, isVin } from "@/lib/vin";
import { refreshDraft } from "@/lib/ai";
import { alertStaff } from "@/lib/sms";
import { startLeadTexts } from "@/lib/followups";
import { emailStaff } from "@/lib/email";
import { CONSENT_TEXT } from "@/lib/consent";
import { siteUrl } from "@/lib/business";
import { cleanSource, gclidOf, newLeadRef } from "@/lib/leads";
import { stockNosIn } from "@/lib/inbound-rules";
import { queueConnectEvent, withStockNo } from "@/lib/connect";

const Body = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(80),
  phone: z.string().max(40),
  email: z.string().trim().max(120).optional().nullable(),
  vinOrVehicle: z.string().trim().max(120).optional().nullable(),
  partType: z.string().trim().max(40).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  smsConsent: z.boolean(),
  partSlug: z.string().max(120).optional().nullable(),
  stockNo: z.string().max(40).optional().nullable(), // options pages have a Stock No. but no listing slug
  sourcePage: z.string().max(200).optional().nullable(),
  gclid: z.string().max(200).optional().nullable(),
  source: z.record(z.string(), z.unknown()).optional().nullable(), // first-touch attribution from the browser
  website: z.string().optional().nullable(), // honeypot: real people leave it empty
});

// Best-effort throttle per IP (resets when the server restarts).
const hits = new Map<string, number[]>();
function throttled(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 10 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 8;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (throttled(ip)) return NextResponse.json({ error: "Too many requests. Please call or text us." }, { status: 429 });

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid request" }, { status: 400 });
  const b = parsed.data;
  if (b.website) return NextResponse.json({ ok: true }); // bot

  const phone = normalizePhone(b.phone);
  if (!phone) return NextResponse.json({ error: "Please enter a valid 10-digit US mobile number." }, { status: 400 });
  if (!b.smsConsent) return NextResponse.json({ error: "Please agree to receive texts so we can send your options." }, { status: 400 });

  const raw = b.vinOrVehicle || "";
  const maybeVin = cleanVin(raw);
  const vin = isVin(maybeVin) ? maybeVin : null;
  const decoded = vin ? await decodeVin(vin).catch(() => null) : null;
  const vehicle = decoded?.summary || (vin ? null : raw || null);
  const part = b.partSlug ? await db.part.findUnique({ where: { slug: b.partSlug } }) : null;
  const partType = b.partType === "Other" ? (part?.partType ?? "Other") : b.partType || part?.partType || null;

  // The listing's own number wins over what the browser sent.
  const stockNo = part?.stockNo || stockNosIn(b.stockNo || "")[0] || null;

  // Same phone + same vehicle + same listing within 10 minutes = double submit; don't text twice.
  const dup = await db.lead.findFirst({
    where: { phone, createdAt: { gte: new Date(Date.now() - 10 * 60_000) }, vin: vin ?? undefined, vehicle: vin ? undefined : vehicle, stockNo },
  });
  if (dup) return NextResponse.json({ ok: true, duplicate: true });

  const convo = await db.conversation.upsert({
    where: { phone },
    create: { phone, name: b.name, vin, vehicle, partType, unread: true },
    update: {
      name: b.name,
      unread: true,
      optedOut: false, // a new opt-in after STOP re-subscribes
      lastMessageAt: new Date(),
      ...(vin ? { vin } : {}),
      ...(vehicle ? { vehicle } : {}),
      ...(partType ? { partType } : {}),
    },
  });

  const source = cleanSource(b.source, { page: b.sourcePage, gclid: b.gclid });
  const lead = await db.lead.create({
    data: {
      ref: await newLeadRef(), source,
      name: b.name, phone, email: b.email || null, vin, vehicle, partType, stockNo, notes: b.notes || null,
      smsConsent: true, consentText: CONSENT_TEXT, consentAt: new Date(), consentIp: ip,
      userAgent: req.headers.get("user-agent")?.slice(0, 300) || null,
      sourcePage: b.sourcePage || null, gclid: b.gclid || gclidOf(source), conversationId: convo.id,
    },
  });
  // Connect: saved now, sent after the response (no-op while the integration is off)
  await queueConnectEvent("lead.created", lead.id, { intake: { kind: "quote", message: withStockNo(stockNo, b.notes) } });

  const summary = [
    `New web request from ${b.name}`,
    stockNo && `Stock No.: ${stockNo}`,
    vehicle && `Vehicle: ${vehicle}`,
    vin && `VIN: ${vin}`,
    partType && `Needs: ${partType}`,
    part && `Viewing: ${part.title}${part.price > 0 ? ` – $${part.price}` : ""} (${siteUrl()}/parts/${part.slug})`,
    b.notes && `Notes: ${b.notes}`,
    b.sourcePage && `Page: ${b.sourcePage}`,
  ].filter(Boolean).join("\n");
  await db.message.create({ data: { conversationId: convo.id, direction: "note", author: "system", kind: "note", body: summary, status: "received" } });

  // instant text now (or at 10 AM if it's late), then follow-ups at 3 h, 1 day and 3 days
  await startLeadTexts({ conversationId: convo.id, name: b.name, vehicle: vehicle ?? (part ? `${part.year} ${part.make} ${part.model}` : null), partType, stockNo });

  after(async () => {
    await refreshDraft(convo.id).catch((e) => console.error("draft failed", e));
    await alertStaff(`New lead ${lead.ref}: ${b.name} ${formatPhone(phone)}${stockNo ? ` – Stock No. ${stockNo}` : ""} – ${vehicle || "no vehicle"} – ${partType || "part"}. ${siteUrl()}/admin/leads/${lead.id}`);
    await emailStaff(
      `New parts request – ${stockNo ? `Stock No. ${stockNo} – ` : ""}${vehicle || part?.title || b.name}`,
      `${summary}\nPhone: ${formatPhone(phone)}${b.email ? `\nEmail: ${b.email}` : ""}\n\nOpen the lead: ${siteUrl()}/admin/leads/${lead.id}\nInbox: ${siteUrl()}/admin/inbox?c=${convo.id}\nLead ref: ${lead.ref}`,
    );
  });

  return NextResponse.json({ ok: true });
}
