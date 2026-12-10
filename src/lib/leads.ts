// Lead desk: work queues, date ranges, attribution and the dashboard numbers. Ported from the
// Used Engine Transmission lead desk and adapted to Junkyard Used Parts's Lead model (vehicle text,
// conversation per phone number).
import { randomInt } from "crypto";
import type { Prisma } from "@prisma/client";
import { db } from "./db";

export const LEAD_STATUSES = ["new", "contacted", "quoted", "won", "lost"] as const;
export const OPEN_STATUSES = ["new", "contacted", "quoted"];

// Lead refs avoid A-F, 0, 1, I and O, and always contain a letter G-Z: stock numbers and options-page
// refs are hex ("JU-1A2B3C"), so a lead ref can never be mistaken for a part.
const REF_ALPHABET = "23456789GHJKLMNPQRSTUVWXYZ";
const randomRef = () => `JU-${Array.from({ length: 6 }, () => REF_ALPHABET[randomInt(REF_ALPHABET.length)]).join("")}`;
export const isLeadRef = (ref: string) => /^JU-[2-9G-HJ-NP-Z]{6}$/.test(ref) && /[G-Z]/.test(ref.slice(3));

/** A new, unused lead ref. */
export async function newLeadRef() {
  for (;;) {
    const ref = randomRef();
    if (!isLeadRef(ref)) continue;
    if (!(await db.lead.findUnique({ where: { ref }, select: { id: true } }))) return ref;
  }
}

export const RANGES = {
  today: { label: "Today", days: 0 },
  "7d": { label: "Last 7 days", days: 7 },
  "30d": { label: "Last 30 days", days: 30 },
  "90d": { label: "Last 90 days", days: 90 },
  all: { label: "All time", days: null },
} as const;
export type RangeKey = keyof typeof RANGES;
export const isRange = (v?: string): v is RangeKey => !!v && v in RANGES;

/** Midnight today in the business's time zone (America/New_York). */
export function startOfTodayNY() {
  const nyNow = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
  const offset = Date.now() - nyNow.getTime();
  const start = new Date(nyNow);
  start.setHours(0, 0, 0, 0);
  return new Date(start.getTime() + offset);
}

/** Start of the range in the business's time zone (America/New_York). */
export function rangeStart(range: RangeKey): Date | null {
  const r = RANGES[range];
  if (r.days === null) return null;
  const start = startOfTodayNY();
  if (r.days) start.setTime(start.getTime() - (r.days - 1) * 86400000);
  return start;
}

/** Named work queues used by the dashboard cards and the leads list. */
export const VIEWS = {
  "needs-reply": { label: "Needs first reply", hint: "New leads nobody has texted or called yet" },
  "follow-up": { label: "Follow-ups due", hint: "Follow-up date is today or overdue" },
  unassigned: { label: "Unassigned", hint: "Open leads with no salesperson" },
  quoted: { label: "Quoted, waiting on customer", hint: "Options sent, no decision yet" },
  won: { label: "Won", hint: "Converted to a sale" },
  lost: { label: "Lost", hint: "Closed without a sale" },
  open: { label: "All open", hint: "New, contacted and quoted" },
} as const;
export type ViewKey = keyof typeof VIEWS;
export const isView = (v?: string): v is ViewKey => !!v && v in VIEWS;

export function viewWhere(view?: ViewKey): Prisma.LeadWhereInput {
  switch (view) {
    case "needs-reply": return { status: "new", firstReplyAt: null };
    case "follow-up": return { status: { in: OPEN_STATUSES }, followUpAt: { lte: endOfTodayNY() } };
    case "unassigned": return { status: { in: OPEN_STATUSES }, assignedTo: null };
    case "quoted": return { status: "quoted" };
    case "won": return { status: "won" };
    case "lost": return { status: "lost" };
    case "open": return { status: { in: OPEN_STATUSES } };
    default: return {};
  }
}

function endOfTodayNY() {
  return new Date(startOfTodayNY().getTime() + 86400000 - 1);
}

/** Names from STAFF_NAMES (empty when it isn't set). */
export function configuredStaff() {
  return (process.env.STAFF_NAMES ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

/** Everyone a lead can be assigned to: STAFF_NAMES, the signed-in person and anyone already assigned. */
export async function staffNames(current?: string | null) {
  const used = (await db.lead.findMany({ where: { assignedTo: { not: null } }, distinct: ["assignedTo"], select: { assignedTo: true } })).map((r) => r.assignedTo!);
  return [...new Set([...configuredStaff(), ...(current ? [current] : []), ...used])].sort((a, b) => a.localeCompare(b));
}

export const vehicleOf = (l: { vehicle: string | null }) => l.vehicle || "";

/** "2014 Ford F-150 5.0L" → "Ford". */
export function makeOf(vehicle: string | null) {
  const m = (vehicle ?? "").match(/^\s*(?:19|20)\d{2}\s+([A-Za-z-]+)/);
  if (!m) return "";
  const w = m[1];
  return w.length <= 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1).toLowerCase();
}

type Touch = Record<string, unknown> | null | undefined;
type SourceJson = { first?: Touch; last?: Touch; page?: string; placement?: string };
const asSource = (json: unknown): SourceJson => {
  if (typeof json === "string") {
    try {
      return JSON.parse(json) as SourceJson;
    } catch {
      return {};
    }
  }
  return json && typeof json === "object" ? (json as SourceJson) : {};
};

/** Where a lead came from, in words: "Google Ads", "Google (organic)", "Direct", ... */
export function sourceOf(json: unknown, gclid?: string | null): string {
  const s = asSource(json);
  const first = s.first ?? {};
  const last = s.last ?? {};
  if (gclid || last.gclid || first.gclid || last.gbraid || first.gbraid || last.wbraid || first.wbraid) return "Google Ads";
  if (last.fbclid || first.fbclid) return "Facebook / Instagram";
  if (last.msclkid || first.msclkid) return "Microsoft Ads";
  const utm = last.utm_source ?? first.utm_source;
  if (utm) return String(utm).slice(0, 30);
  const ref = String(first.referrer ?? "");
  if (/google\./.test(ref)) return "Google (organic)";
  if (/bing\./.test(ref)) return "Bing (organic)";
  if (/facebook|instagram/.test(ref)) return "Social";
  if (ref && !/junkyardusedparts\.com/.test(ref)) return "Referral";
  if (s.first) return "Direct";
  return "Unknown";
}

type CleanTouch = Record<string, string | number>;
export type LeadSource = { first?: CleanTouch; last?: CleanTouch; page?: string; placement?: string };
const TOUCH_KEYS = ["landing", "referrer", "t", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "gbraid", "wbraid", "fbclid", "msclkid"];

/** The browser's attribution, reduced to known keys and short strings, ready for Lead.source. */
export function cleanSource(raw: unknown, fallback: { page?: string | null; placement?: string; gclid?: string | null } = {}): LeadSource {
  const s = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const touch = (v: unknown) => {
    if (!v || typeof v !== "object") return undefined;
    const out: CleanTouch = {};
    for (const k of TOUCH_KEYS) {
      const x = (v as Record<string, unknown>)[k];
      if (typeof x === "string" && x) out[k] = x.slice(0, 200);
      else if (typeof x === "number" && Number.isFinite(x)) out[k] = x;
    }
    return Object.keys(out).length ? out : undefined;
  };
  let first = touch(s.first);
  if (fallback.gclid && !first?.gclid) first = { ...(first ?? {}), gclid: fallback.gclid.slice(0, 200) };
  const page = typeof s.page === "string" ? s.page.slice(0, 200) : fallback.page || undefined;
  const placement = typeof s.placement === "string" ? s.placement.slice(0, 80) : fallback.placement;
  return JSON.parse(JSON.stringify({ first, last: touch(s.last), page, placement }));
}

/** The Google Ads click id in a lead's attribution, if any. */
export const gclidOf = (s: LeadSource) => String(s.last?.gclid || s.first?.gclid || "") || null;

export function placementOf(json: unknown): string {
  return String(asSource(json).placement ?? "unknown");
}

export async function dashboardStats(range: RangeKey) {
  const since = rangeStart(range);
  const created: Prisma.LeadWhereInput = since ? { createdAt: { gte: since } } : {};
  const [inRange, needsReply, followUps, unassigned, quoted, wonInRange, lostInRange, openTotal, unreadTexts] = await Promise.all([
    db.lead.findMany({
      where: created,
      select: { id: true, createdAt: true, status: true, assignedTo: true, partType: true, vehicle: true, source: true, gclid: true, saleCents: true, firstReplyAt: true },
    }),
    db.lead.count({ where: viewWhere("needs-reply") }),
    db.lead.count({ where: viewWhere("follow-up") }),
    db.lead.count({ where: viewWhere("unassigned") }),
    db.lead.count({ where: viewWhere("quoted") }),
    db.lead.findMany({ where: { status: "won", ...(since ? { closedAt: { gte: since } } : {}) }, select: { saleCents: true, assignedTo: true } }),
    db.lead.count({ where: { status: "lost", ...(since ? { closedAt: { gte: since } } : {}) } }),
    db.lead.count({ where: viewWhere("open") }),
    db.conversation.count({ where: { unread: true } }),
  ]);

  const total = inRange.length;
  const wonFromRange = inRange.filter((l) => l.status === "won").length;
  const revenue = wonInRange.reduce((a, l) => a + (l.saleCents ?? 0), 0);
  const replyMins = inRange.filter((l) => l.firstReplyAt).map((l) => (l.firstReplyAt!.getTime() - l.createdAt.getTime()) / 60000).sort((a, b) => a - b);
  const medianReply = replyMins.length ? replyMins[Math.floor(replyMins.length / 2)] : null;

  // Leads per day (max 90 bars)
  const days = since ? Math.max(1, Math.min(90, Math.ceil((Date.now() - since.getTime()) / 86400000))) : 30;
  const fmt = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const perDay = new Map<string, { leads: number; won: number }>();
  for (let i = days - 1; i >= 0; i--) perDay.set(fmt(new Date(Date.now() - i * 86400000)), { leads: 0, won: 0 });
  for (const l of inRange) {
    const row = perDay.get(fmt(l.createdAt));
    if (row) {
      row.leads++;
      if (l.status === "won") row.won++;
    }
  }

  const group = (key: (l: (typeof inRange)[number]) => string) => {
    const m = new Map<string, { total: number; won: number }>();
    for (const l of inRange) {
      const k = key(l) || "—";
      const g = m.get(k) ?? { total: 0, won: 0 };
      g.total++;
      if (l.status === "won") g.won++;
      m.set(k, g);
    }
    return [...m.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.total - a.total);
  };

  const byStatus = LEAD_STATUSES.map((s) => ({ status: s, count: inRange.filter((l) => l.status === s).length }));

  return {
    total, needsReply, followUps, unassigned, quoted, openTotal, unreadTexts,
    won: wonInRange.length, wonFromRange, lost: lostInRange, revenue, medianReply,
    conversion: total ? wonFromRange / total : 0,
    perDay: [...perDay.entries()].map(([day, v]) => ({ day, ...v })),
    bySource: group((l) => sourceOf(l.source, l.gclid)),
    byPart: group((l) => (l.partType ? l.partType[0].toUpperCase() + l.partType.slice(1).toLowerCase() : "Not specified")),
    byMake: group((l) => makeOf(l.vehicle)).filter((r) => r.name !== "—").slice(0, 8),
    byAssignee: group((l) => l.assignedTo ?? "Unassigned"),
    byStatus,
  };
}
