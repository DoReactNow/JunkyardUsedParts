// Connect (jdconnect.in) lead sync, contract v1 — see CONNECT_INTEGRATION.md.
//
// Every lead event goes into the ConnectOutbox table first and is sent afterwards (right after the
// response, and again by the every-minute worker in src/instrumentation.ts), so Connect being slow or
// down never affects a customer form or a staff action. With CONNECT_LEAD_WEBHOOK_URL or
// CONNECT_LEAD_SECRET empty, nothing here writes or sends anything.
import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { after } from "next/server";
import type { Lead, Prisma } from "@prisma/client";
import { db } from "./db";
import { siteUrl } from "./business";
import { normalizePhone } from "./phone";

export type ConnectEvent = "lead.created" | "lead.updated" | "lead.replied" | "lead.deleted";
export type LeadKind = "quote" | "order_request" | "checkout" | "abandoned_checkout" | "price_text" | "inbound_text" | "other";

/** Facts known only when the lead is created (not stored on the Lead row). Never card data. */
export type LeadIntake = { kind?: LeadKind; message?: string | null; city?: string | null; state?: string | null; zip?: string | null };
export type ReplyInfo = { at: string; by: string | null; channel: "sms" | "call" };
type OutboxPayload = { intake?: LeadIntake; reply?: ReplyInfo };

/** Max clock difference accepted on signed requests (both directions). */
export const MAX_SKEW_SECONDS = 300;
/** Back-off after each failed attempt, in minutes; hourly after that, for 24 hours. */
const RETRY_MINUTES = [1, 2, 5, 10, 30];
const GIVE_UP_MS = 24 * 3600_000;
const SEND_TIMEOUT_MS = 10_000;

export function connectConfig(env: Record<string, string | undefined> = process.env) {
  const url = env.CONNECT_LEAD_WEBHOOK_URL?.trim();
  const secret = env.CONNECT_LEAD_SECRET?.trim();
  return url && secret ? { url, secret } : null;
}
export const connectEnabled = () => connectConfig() !== null;

// ───────────────────────── signing ─────────────────────────

/** "sha256=" + hex HMAC-SHA256(secret, "<timestamp>.<raw body>"). */
export function signConnect(secret: string, timestamp: string | number, body: string) {
  return "sha256=" + createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

/** Checks X-Connect-Signature / X-Connect-Timestamp in constant time; false when anything is off. */
export function verifyConnectSignature(opts: { secret: string; timestamp: string | null; signature: string | null; body: string; now?: number }) {
  const { secret, timestamp, signature, body } = opts;
  if (!secret || !timestamp || !signature || !/^\d{1,12}$/.test(timestamp)) return false;
  const nowSec = Math.floor((opts.now ?? Date.now()) / 1000);
  if (Math.abs(nowSec - Number(timestamp)) > MAX_SKEW_SECONDS) return false;
  const expected = Buffer.from(signConnect(secret, timestamp, body));
  const given = Buffer.from(signature.trim().toLowerCase());
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// ───────────────────────── payload ─────────────────────────

/** Removes anything that looks like card data (card numbers, CVV, expiry, "Card: …" notes). */
export function stripCardData(text: string | null | undefined): string | null {
  if (!text) return null;
  const out = text
    .replace(/card\s*:[^.\n]*(\(\*+\d{2,4}\))?\.?/gi, "")
    .replace(/\*{2,}\s*\d{2,4}/g, "")
    .replace(/\b(?:\d[ -]?){12,18}\d\b/g, "[removed]")
    .replace(/\b(?:cvv2?|cvc2?|cid|security code)\b\s*[:#=-]?\s*\d{3,4}\b/gi, "[removed]")
    .replace(/\bexp(?:iry|iration|\.)?(?:\s*date)?\s*[:#=-]?\s*\d{1,2}\s*[/-]\s*\d{2,4}\b/gi, "[removed]")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return out ? out.slice(0, 2000) : null;
}

/** The intake message for Connect, led by the Stock No. (the contract has no field of its own for it). */
export function withStockNo(stockNo: string | null | undefined, message: string | null | undefined) {
  if (!stockNo || message?.includes(stockNo)) return message || null;
  return `Stock No. ${stockNo}${message ? `. ${message}` : ""}`;
}

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
const placementOf = (source: Prisma.JsonValue) =>
  source && typeof source === "object" && !Array.isArray(source) ? String((source as Record<string, unknown>).placement ?? "") : "";

type LeadRow = Pick<Lead, "id" | "ref" | "status" | "name" | "phone" | "email" | "partType" | "vehicle" | "vin" | "assignedTo" | "followUpAt" | "createdAt" | "source"> & {
  sourcePage?: string | null;
};

function productUrlOf(lead: LeadRow, base: string): string | null {
  const root = base.replace(/\/+$/, "");
  const rawPage =
    lead.sourcePage ??
    (lead.source && typeof lead.source === "object" && !Array.isArray(lead.source)
      ? (lead.source as Record<string, unknown>).page
      : null);
  if (typeof rawPage !== "string") return null;
  const trimmed = rawPage.trim();
  if (!trimmed) return null;
  try {
    const baseUrl = new URL(root);
    const url = /^https?:\/\//i.test(trimmed)
      ? new URL(trimmed)
      : new URL(trimmed.startsWith("/") ? trimmed : `/${trimmed}`, root);
    if (url.hostname.replace(/^www\./, "") !== baseUrl.hostname.replace(/^www\./, "")) return null;
    const path = url.pathname.replace(/\/+$/, "");
    const m = /^\/parts\/([^/]+)$/.exec(path);
    if (!m || m[1] === "options") return null;
    return `${root}${path}`;
  } catch {
    return null;
  }
}

/**
 * The contract's `lead` object, built from the current Lead row. `message` comes only from the intake
 * (the customer's own form note): Lead.notes is never sent, because staff edit it and checkout puts
 * order and card details in it.
 */
export function buildLeadPayload(lead: LeadRow, intake: LeadIntake = {}, base = siteUrl()) {
  const root = base.replace(/\/+$/, "");
  const placement = placementOf(lead.source);
  const kind: LeadKind = intake.kind ?? (placement === "checkout" ? "checkout" : placement === "inbound_text" ? "inbound_text" : "quote");
  return {
    id: String(lead.id),
    ref: lead.ref ?? null,
    kind,
    status: lead.status,
    name: lead.name || null,
    phone: normalizePhone(lead.phone) ?? (lead.phone || null),
    email: lead.email || null,
    partType: lead.partType || null,
    vehicle: lead.vehicle?.trim() || null,
    vin: lead.vin || null,
    zip: intake.zip || null,
    state: intake.state || null,
    city: intake.city || null,
    message: stripCardData(intake.message),
    assignedTo: lead.assignedTo || null,
    followUpAt: iso(lead.followUpAt),
    productUrl: productUrlOf(lead, root),
    adminUrl: `${root}/admin/leads/${lead.id}`,
    createdAt: iso(lead.createdAt),
  };
}

// ───────────────────────── outbox ─────────────────────────

/**
 * Saves one event for Connect and starts sending it after the response. Never throws, and does
 * nothing at all while the integration is off.
 */
export async function queueConnectEvent(event: ConnectEvent, leadId: string, extra?: OutboxPayload) {
  if (!connectEnabled()) return;
  try {
    const payload: OutboxPayload = {};
    if (extra?.intake) payload.intake = { ...extra.intake, message: stripCardData(extra.intake.message) };
    if (extra?.reply) payload.reply = extra.reply;
    await db.connectOutbox.create({ data: { eventId: randomUUID(), event, leadId, payload: payload as Prisma.InputJsonObject } });
    console.log(`[connect] queued ${event} for lead ${leadId}`);
    kickConnectOutbox();
  } catch (e) {
    console.error(`[connect] could not queue ${event} for lead ${leadId}`, e);
  }
}

/** Sends due events once the current response is finished (or right away outside a request). */
export function kickConnectOutbox() {
  if (!connectEnabled()) return;
  const run = () => processConnectOutbox().catch((e) => console.error("[connect] outbox run failed", e));
  try {
    after(run);
  } catch {
    void run(); // not inside a request (worker, script)
  }
}

type Snapshot = Pick<Lead, "id" | "status" | "assignedTo" | "followUpAt">;
const changed = (a: Snapshot, b: Snapshot) =>
  a.status !== b.status || a.assignedTo !== b.assignedTo || (a.followUpAt?.getTime() ?? null) !== (b.followUpAt?.getTime() ?? null);

/**
 * Runs a site-side change to leads and queues `lead.updated` for each lead whose status, assignee or
 * follow-up date it changed. With the integration off this is just `fn()`.
 */
export async function trackLeadUpdates<T>(where: Prisma.LeadWhereInput, fn: () => Promise<T>): Promise<T> {
  if (!connectEnabled()) return fn();
  const select = { id: true, status: true, assignedTo: true, followUpAt: true } as const;
  const before = await db.lead.findMany({ where, select }).catch(() => null);
  const result = await fn();
  if (before?.length) {
    try {
      const now = await db.lead.findMany({ where: { id: { in: before.map((l) => l.id) } }, select });
      for (const l of now) {
        const old = before.find((b) => b.id === l.id);
        if (old && changed(old, l)) await queueConnectEvent("lead.updated", l.id);
      }
    } catch (e) {
      console.error("[connect] could not check lead changes", e);
    }
  }
  return result;
}

const g = globalThis as unknown as { __connectOutbox?: { running: boolean; again: boolean } };
const lock = (g.__connectOutbox ??= { running: false, again: false });

/**
 * Sends due events, oldest first, one lead at a time in order: a lead whose oldest event is waiting to
 * be retried holds back its later events. Safe to call often; overlapping calls share one run.
 */
export async function processConnectOutbox() {
  const cfg = connectConfig();
  if (!cfg) return { sent: 0, failed: 0 };
  if (lock.running) {
    lock.again = true;
    return { sent: 0, failed: 0 };
  }
  lock.running = true;
  const total = { sent: 0, failed: 0 };
  try {
    do {
      lock.again = false;
      const rows = await db.connectOutbox.findMany({ where: { sentAt: null, failedAt: null }, orderBy: { id: "asc" }, take: 200 });
      const held = new Set<string>();
      for (const row of rows) {
        if (held.has(row.leadId)) continue;
        if (row.nextAttemptAt.getTime() > Date.now()) {
          held.add(row.leadId);
          continue;
        }
        const r = await sendOne(row, cfg);
        if (r === "sent") total.sent++;
        else if (r === "failed") total.failed++;
        else held.add(row.leadId);
      }
    } while (lock.again);
  } finally {
    lock.running = false;
  }
  return total;
}

type OutboxRow = Awaited<ReturnType<typeof db.connectOutbox.findMany>>[number];

async function sendOne(row: OutboxRow, cfg: { url: string; secret: string }): Promise<"sent" | "failed" | "retry" | "skipped"> {
  // Claim the row so a second process or run can't send it at the same time.
  const claimed = await db.connectOutbox.updateMany({
    where: { id: row.id, sentAt: null, failedAt: null, nextAttemptAt: row.nextAttemptAt },
    data: { nextAttemptAt: new Date(Date.now() + 2 * 60_000) },
  });
  if (!claimed.count) return "skipped";

  const payload = (row.payload ?? {}) as OutboxPayload;
  let lead: Record<string, unknown>;
  if (row.event === "lead.deleted") {
    lead = { id: row.leadId };
  } else {
    const current = await db.lead.findUnique({ where: { id: row.leadId } });
    if (!current) {
      await db.connectOutbox.update({ where: { id: row.id }, data: { failedAt: new Date(), lastError: "lead no longer exists" } });
      console.error(`[connect] dropped ${row.event} for lead ${row.leadId}: lead no longer exists`);
      return "failed";
    }
    let intake = payload.intake;
    if (!intake) {
      const created = await db.connectOutbox.findFirst({ where: { leadId: row.leadId, event: "lead.created" }, orderBy: { id: "asc" } });
      intake = ((created?.payload ?? {}) as OutboxPayload).intake;
    }
    lead = buildLeadPayload(current, intake);
  }

  const body = JSON.stringify({ event: row.event, occurredAt: row.createdAt.toISOString(), lead, ...(row.event === "lead.replied" && payload.reply ? { reply: payload.reply } : {}) });
  const ts = String(Math.floor(Date.now() / 1000));
  let status = 0;
  let error = "";
  try {
    const res = await fetch(cfg.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Connect-Timestamp": ts, "X-Connect-Event-Id": row.eventId, "X-Connect-Signature": signConnect(cfg.secret, ts, body) },
      body,
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    status = res.status;
    if (!res.ok) error = `HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`;
  } catch (e) {
    error = `network: ${e instanceof Error ? e.message : String(e)}`.slice(0, 400);
  }

  const attempts = row.attempts + 1;
  if (!error) {
    await db.connectOutbox.update({ where: { id: row.id }, data: { sentAt: new Date(), attempts, lastError: null } });
    console.log(`[connect] sent ${row.event} for lead ${row.leadId} (HTTP ${status})`);
    return "sent";
  }
  // 422 = Connect rejected the body: retrying won't help. 401/404 are usually a wrong secret or URL,
  // which can be fixed in the settings, so those keep retrying like 5xx, 429 and network errors.
  const retryable = status === 0 || status >= 500 || [401, 404, 408, 425, 429].includes(status);
  const tooOld = Date.now() - row.createdAt.getTime() >= GIVE_UP_MS;
  if (!retryable || tooOld) {
    await db.connectOutbox.update({ where: { id: row.id }, data: { failedAt: new Date(), attempts, lastError: error } });
    console.error(`[connect] gave up on ${row.event} for lead ${row.leadId} after ${attempts} attempt(s): ${error}`);
    return "failed";
  }
  const waitMin = RETRY_MINUTES[attempts - 1] ?? 60;
  await db.connectOutbox.update({ where: { id: row.id }, data: { attempts, lastError: error, nextAttemptAt: new Date(Date.now() + waitMin * 60_000) } });
  console.warn(`[connect] ${row.event} for lead ${row.leadId} failed (${error}); retry in ${waitMin} min`);
  return "retry";
}
