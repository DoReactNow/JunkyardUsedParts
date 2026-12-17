"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { checkPassword, endSession, requireAdmin, startSession } from "@/lib/auth";
import { refreshDraft } from "@/lib/ai";
import { sendText, smsLive } from "@/lib/sms";
import { importParts } from "@/lib/import-parts";
import { convertSalesRows, isSalesSheet, readTable } from "@/lib/sales-import";
import { normalizePhone } from "@/lib/phone";
import { recordInbound } from "@/lib/inbound";
import { deleteUpload } from "@/lib/uploads";
import { LEAD_STATUSES, OPEN_STATUSES, configuredStaff } from "@/lib/leads";
import { statusSideEffects } from "@/lib/lead-status";
import { connectEnabled, queueConnectEvent, trackLeadUpdates } from "@/lib/connect";
import { isReviewBadge } from "@/lib/reviews";

const refreshAdmin = () => revalidatePath("/admin", "layout");

export async function login(_: unknown, form: FormData) {
  await new Promise((r) => setTimeout(r, 400)); // slows down password guessing
  if (!checkPassword(String(form.get("password") || ""))) return { error: "Wrong password" };
  // With STAFF_NAMES set, staff pick their name so leads can be assigned to them.
  const staff = configuredStaff();
  let name: string | null = null;
  if (staff.length) {
    const typed = String(form.get("name") || "").trim().toLowerCase();
    name = staff.find((n) => n.toLowerCase() === typed) ?? null;
    if (!name) return { error: "Choose your name" };
  }
  await startSession(name);
  const next = String(form.get("next") || "");
  redirect(next.startsWith("/admin") && !next.startsWith("/admin/login") ? next : "/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

/** The one SMS send path for staff (Inbox and lead pages). */
export async function sendReply(conversationId: string, body: string) {
  const me = await requireAdmin();
  const text = body.trim();
  if (!text) return { error: "Message is empty" };
  const convo = await db.conversation.findUniqueOrThrow({ where: { id: conversationId } });
  const msg = await sendText({ conversationId, to: convo.phone, body: text, author: "staff" });
  await db.conversation.update({ where: { id: conversationId }, data: { unread: false, aiDraft: null, aiDraftNote: null, aiDraftParts: null } });
  const replied = msg.direction === "out" && msg.status !== "failed";
  await trackLeadUpdates({ conversationId }, async () => {
    await db.lead.updateMany({ where: { conversationId, status: { in: ["new", "contacted"] } }, data: { status: "quoted" } });
    if (replied) {
      await db.lead.updateMany({ where: { conversationId, firstReplyAt: null }, data: { firstReplyAt: new Date() } });
      if (me) await db.lead.updateMany({ where: { conversationId, assignedTo: null, status: { in: ["new", "contacted", "quoted"] } }, data: { assignedTo: me } });
    }
  });
  if (replied) await queueStaffReply(conversationId, me, "sms");
  refreshAdmin();
  return { status: msg.status };
}

export async function regenerateDraft(conversationId: string) {
  await requireAdmin();
  await refreshDraft(conversationId);
  refreshAdmin();
}

export async function markRead(conversationId: string) {
  await requireAdmin();
  await db.conversation.update({ where: { id: conversationId }, data: { unread: false } });
  refreshAdmin();
}

export async function setLeadStatus(conversationId: string, status: string) {
  await requireAdmin();
  if (!(LEAD_STATUSES as readonly string[]).includes(status)) return;
  const closed = status === "won" || status === "lost";
  await trackLeadUpdates({ conversationId }, () =>
    db.lead.updateMany({ where: { conversationId, status: { not: status } }, data: { status, closedAt: closed ? new Date() : null } }),
  );
  await statusSideEffects(conversationId, status);
  refreshAdmin();
}

/** Connect: a staff text to a conversation counts as a reply on its open leads (else its latest lead). */
async function queueStaffReply(conversationId: string, me: string | null, channel: "sms" | "call") {
  if (!connectEnabled()) return;
  const leads = await db.lead.findMany({ where: { conversationId }, orderBy: { createdAt: "desc" }, select: { id: true, status: true } }).catch(() => []);
  const open = leads.filter((l) => OPEN_STATUSES.includes(l.status));
  const reply = { at: new Date().toISOString(), by: me, channel };
  for (const l of open.length ? open : leads.slice(0, 1)) await queueConnectEvent("lead.replied", l.id, { reply });
}

/** Lead page form: status, assignee, follow-up date, sale amount, notes. */
export async function updateLead(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id"));
  const lead = await db.lead.findUnique({ where: { id } });
  if (!lead) return;
  const status = String(form.get("status") ?? "");
  const data: Record<string, unknown> = {};
  const statusChanged = (LEAD_STATUSES as readonly string[]).includes(status) && status !== lead.status;
  if (statusChanged) {
    data.status = status;
    data.closedAt = status === "won" || status === "lost" ? new Date() : null;
  }
  if (form.has("notes")) data.notes = String(form.get("notes")).slice(0, 4000) || null;
  if (form.has("assignedTo")) data.assignedTo = String(form.get("assignedTo")).trim().slice(0, 60) || null;
  if (form.has("followUpAt")) {
    const v = String(form.get("followUpAt"));
    data.followUpAt = /^\d{4}-\d{2}-\d{2}$/.test(v) ? nineAmNY(v) : null;
  }
  if (form.has("sale")) {
    const v = parseFloat(String(form.get("sale")).replace(/[$,\s]/g, ""));
    data.saleCents = Number.isFinite(v) && v > 0 ? Math.round(v * 100) : null;
  }
  await trackLeadUpdates({ id }, () => db.lead.update({ where: { id }, data }));
  if (statusChanged && lead.conversationId) await statusSideEffects(lead.conversationId, status);
  refreshAdmin();
}

/** 9 AM Eastern on a "YYYY-MM-DD" day. */
function nineAmNY(day: string) {
  const guess = new Date(`${day}T09:00:00Z`);
  const ny = new Date(guess.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const utc = new Date(guess.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(guess.getTime() + (utc.getTime() - ny.getTime()));
}

/** "YYYY-MM-DD" in Eastern time, n days from today. */
function dayFromNow(n: number) {
  return new Date(Date.now() + n * 86400000).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

/** Quick actions on a lead: assign to me, log a phone call, snooze the follow-up. */
export async function quickAction(form: FormData) {
  const me = await requireAdmin();
  const id = String(form.get("id"));
  const action = String(form.get("action"));
  const lead = await db.lead.findUnique({ where: { id } });
  if (!lead) return;
  await trackLeadUpdates({ id }, async () => {
    if (action === "assign-me" && me) await db.lead.update({ where: { id }, data: { assignedTo: me } });
    if (action === "logged-call") {
      await db.lead.update({
        where: { id },
        data: { firstReplyAt: lead.firstReplyAt ?? new Date(), status: lead.status === "new" ? "contacted" : lead.status, assignedTo: lead.assignedTo ?? me },
      });
      if (lead.conversationId) {
        await db.message.create({
          data: { conversationId: lead.conversationId, direction: "note", author: "staff", kind: "note", body: `Phone call logged${me ? ` by ${me}` : ""}`, status: "received" },
        });
      }
    }
    const snooze: Record<string, number> = { "follow-1": 1, "follow-3": 3, "follow-7": 7 };
    if (action in snooze) await db.lead.update({ where: { id }, data: { followUpAt: nineAmNY(dayFromNow(snooze[action])) } });
    if (action === "follow-clear") await db.lead.update({ where: { id }, data: { followUpAt: null } });
  });
  if (action === "logged-call") await queueConnectEvent("lead.replied", id, { reply: { at: new Date().toISOString(), by: me, channel: "call" } });
  refreshAdmin();
}

/** Demo mode only: pretend a customer texted us, to try the flow without RingCentral. */
export async function simulateInbound(form: FormData) {
  await requireAdmin();
  if (smsLive()) return;
  const phone = normalizePhone(String(form.get("phone") || ""));
  const body = String(form.get("body") || "").trim();
  if (!phone || !body) return;
  const { convo, needsReply } = await recordInbound(phone, body, null);
  if (!convo) return;
  if (needsReply) await refreshDraft(convo.id);
  refreshAdmin();
  redirect(`/admin/inbox?c=${convo.id}`);
}

export async function setPartStatus(id: string, status: string) {
  await requireAdmin();
  await db.part.update({ where: { id }, data: { status } });
  revalidatePath("/admin/parts");
}

export async function updatePrice(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id"));
  const price = Math.round(Number(form.get("price")));
  if (price > 0) await db.part.update({ where: { id }, data: { price } });
  revalidatePath("/admin/parts");
}

export async function uploadCsv(_: unknown, form: FormData) {
  await requireAdmin();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { message: "Choose a .xlsx or .csv file first." };
  let rows = await readTable(file.name, Buffer.from(await file.arrayBuffer()));
  let summary = "";
  let skipped: { line: number; reason: string }[] = [];
  if (isSalesSheet(rows)) {
    const conv = convertSalesRows(rows);
    summary = `Sales sheet: ${conv.stats.rows} sales → ${conv.stats.listings} listings (${conv.stats.mergedDuplicates} repeats merged). `;
    skipped = conv.skipped;
    rows = conv.listings;
    await db.siteData.upsert({ where: { key: "sales" }, create: { key: "sales", value: conv.summary }, update: { value: conv.summary } });
  }
  const res = await importParts(rows);
  let retired = 0;
  if (form.get("replace")) {
    const keep = rows.map((r) => r.stock_no).filter(Boolean);
    retired = (await db.part.updateMany({ where: { stockNo: { notIn: keep }, status: "available" }, data: { status: "sold" } })).count;
  }
  revalidatePath("/admin/parts");
  return {
    message: `${summary}Added ${res.created}, updated ${res.updated}${retired ? `, marked ${retired} old listings sold` : ""}. ${skipped.length + res.skipped.length} rows skipped.`,
    skipped: [...skipped, ...res.skipped].slice(0, 25),
  };
}

/** Removes one uploaded photo from a listing (and its file). */
export async function deletePartPhoto(id: string, url: string) {
  await requireAdmin();
  const part = await db.part.findUnique({ where: { id }, select: { photos: true, slug: true } });
  if (!part?.photos.includes(url)) return;
  await db.part.update({ where: { id }, data: { photos: part.photos.filter((p) => p !== url) } });
  await deleteUpload(url);
  revalidatePath(`/admin/parts/${id}/photos`);
  revalidatePath(`/parts/${part.slug}`);
}

/** Makes a photo the listing's main photo (shown first on cards and the product page). */
export async function makeMainPhoto(id: string, url: string) {
  await requireAdmin();
  const part = await db.part.findUnique({ where: { id }, select: { photos: true, slug: true } });
  if (!part?.photos.includes(url)) return;
  await db.part.update({ where: { id }, data: { photos: [url, ...part.photos.filter((p) => p !== url)] } });
  revalidatePath(`/admin/parts/${id}/photos`);
  revalidatePath(`/parts/${part.slug}`);
}

/** Moderates a customer-submitted review and sets its public badge ("Google" | "Verified" | "Customer"). */
export async function moderateReview(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id") || "");
  const decision = String(form.get("decision") || "");
  const rawBadge = String(form.get("badge") || "Customer");
  const badge = isReviewBadge(rawBadge) ? rawBadge : "Customer";
  if (!id) return;

  if (decision === "delete") {
    await db.review.delete({ where: { id } }).catch(() => null);
  } else if (decision === "approve") {
    const existing = await db.review.findUnique({ where: { id }, select: { approvedAt: true } });
    if (existing) {
      await db.review.update({
        where: { id },
        data: { status: "approved", badge, approvedAt: existing.approvedAt ?? new Date() },
      });
    }
  } else if (decision === "reject") {
    await db.review.update({
      where: { id },
      data: { status: "rejected", badge },
    });
  } else if (decision === "pending") {
    await db.review.update({
      where: { id },
      data: { status: "pending", approvedAt: null },
    });
  }

  revalidatePath("/admin/reviews");
  revalidatePath("/reviews");
}
