// Live website activity for Admin → Live and the dashboard's "Live now" strip. Events come from
// <SiteTracker /> through /api/track; leads come from the Lead table and are merged into the feed.
import { db } from "./db";
import { startOfTodayNY } from "./leads";

export const EVENT_TYPES = ["page_view", "part_view", "search", "vin_lookup", "quote_start", "checkout_start", "call_click", "text_click", "email_click"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

const KEEP_DAYS = 90;
const NOW_WINDOW = 5 * 60_000;

/** "utm:google" → "google"; a referrer URL → its host ("Google" for google.*). Null for direct visits. */
export function sourceLabel(raw?: string | null) {
  if (!raw) return null;
  if (raw.startsWith("utm:")) {
    const utm = raw.slice(4, 60).trim();
    const known: Record<string, string> = { google: "Google", bing: "Bing", facebook: "Facebook", fb: "Facebook", instagram: "Instagram", ig: "Instagram", youtube: "YouTube", tiktok: "TikTok" };
    return known[utm.toLowerCase()] ?? (utm || null);
  }
  try {
    const host = new URL(raw).host.replace(/^www\./, "");
    if (/junkyardusedparts\.com$/.test(host) || host.startsWith("localhost")) return null;
    if (/(^|\.)google\./.test(host)) return "Google";
    if (/(^|\.)bing\./.test(host)) return "Bing";
    if (/(^|\.)(facebook|fb)\./.test(host) || host === "m.facebook.com" || host === "l.facebook.com") return "Facebook";
    if (/instagram\./.test(host)) return "Instagram";
    if (/yahoo\./.test(host)) return "Yahoo";
    if (/duckduckgo\./.test(host)) return "DuckDuckGo";
    if (/chatgpt\.com|openai\.com/.test(host)) return "ChatGPT";
    return host.slice(0, 60);
  } catch {
    return null;
  }
}

let lastPrune = 0;
/** Deletes events older than 90 days, at most every 6 hours. Never throws. */
export function pruneSiteEvents() {
  if (Date.now() - lastPrune < 6 * 3600_000) return;
  lastPrune = Date.now();
  db.siteEvent
    .deleteMany({ where: { createdAt: { lt: new Date(Date.now() - KEEP_DAYS * 86400_000) } } })
    .catch((e) => console.error("[track] prune failed", e));
}

type Meta = Record<string, string | number | undefined>;
type Ev = { type: string; path: string; ref: string | null; source: string | null; device: string; meta: unknown };

const money = (n: unknown) => (typeof n === "number" ? `$${n.toLocaleString("en-US")}` : typeof n === "string" && n ? n : "");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const pagePath = (p: string) => p.split("?")[0];

/** One event in plain words: "Mobile visitor from Google viewed 2019 Ford F-150 engine, JU-1A2B3C, $1,589". */
export function describeEvent(e: Ev) {
  const m = (e.meta ?? {}) as Meta;
  const who = `${cap(e.device)} visitor${e.source ? ` from ${e.source}` : ""}`;
  switch (e.type) {
    case "part_view":
      return `${who} viewed ${[m.title || "a part", e.ref, money(m.price)].filter(Boolean).join(", ")}`;
    case "search":
      return `Someone searched '${m.q || "parts"}'${typeof m.count === "number" ? ` (${m.count.toLocaleString()} result${m.count === 1 ? "" : "s"})` : ""}`;
    case "vin_lookup":
      return `${who} checked a VIN${m.vehicle ? `: ${m.vehicle}` : ""}${typeof m.matches === "number" ? ` (${m.matches} match${m.matches === 1 ? "" : "es"})` : ""}`;
    case "quote_start":
      return `${who} started a quote request on ${pagePath(e.path)}`;
    case "checkout_start":
      return `${who} opened checkout${m.title ? ` for ${m.title}` : ""}${m.price ? `, ${money(m.price)}` : ""}`;
    case "call_click":
      return `Call button tapped on ${pagePath(e.path)}`;
    case "text_click":
      return `Text button tapped on ${pagePath(e.path)}`;
    case "email_click":
      return `Email link tapped on ${pagePath(e.path)}`;
    default:
      return `${who} viewed ${pagePath(e.path)}`;
  }
}

const distinct = async (where: object) => (await db.siteEvent.groupBy({ by: ["sessionId"], where })).length;

/** The compact numbers for the dashboard strip. */
export async function liveStrip() {
  const today = startOfTodayNY();
  const [now, lastHour, leadsToday] = await Promise.all([
    distinct({ createdAt: { gte: new Date(Date.now() - NOW_WINDOW) } }),
    db.siteEvent.count({ where: { createdAt: { gte: new Date(Date.now() - 3600_000) } } }),
    db.lead.count({ where: { createdAt: { gte: today } } }),
  ]);
  return { now, lastHour, leadsToday };
}

/** Everything on Admin → Live. */
export async function liveSnapshot() {
  const today = startOfTodayNY();
  const since5 = new Date(Date.now() - NOW_WINDOW);
  const [events, leads, recentEvents, todayByType, visitsToday, leadsToday, wonToday, topRefs] = await Promise.all([
    db.siteEvent.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    db.lead.findMany({ where: { createdAt: { gte: new Date(Date.now() - 7 * 86400_000) } }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, ref: true, name: true, vehicle: true, partType: true, createdAt: true } }),
    db.siteEvent.findMany({ where: { createdAt: { gte: since5 } }, orderBy: { createdAt: "desc" }, select: { sessionId: true, path: true, type: true, ref: true, meta: true } }),
    db.siteEvent.groupBy({ by: ["type", "sessionId"], where: { createdAt: { gte: today }, type: { in: ["part_view", "quote_start", "checkout_start", "vin_lookup"] } } }),
    distinct({ createdAt: { gte: today } }),
    db.lead.count({ where: { createdAt: { gte: today } } }),
    db.lead.count({ where: { status: "won", closedAt: { gte: today } } }),
    db.siteEvent.groupBy({ by: ["ref"], where: { createdAt: { gte: today }, type: "part_view", ref: { not: null } }, _count: { _all: true }, orderBy: { _count: { ref: "desc" } }, take: 10 }),
  ]);

  // Pages being viewed right now: each visitor's latest page in the last 5 minutes.
  const latest = new Map<string, (typeof recentEvents)[number]>();
  for (const e of recentEvents) if (!latest.has(e.sessionId)) latest.set(e.sessionId, e);
  const pages = new Map<string, { path: string; label: string; visitors: number }>();
  for (const e of latest.values()) {
    const path = pagePath(e.path);
    const title = (e.meta as Meta)?.title;
    const p = pages.get(path) ?? { path, label: title ? `${title}${e.ref ? ` · ${e.ref}` : ""}` : path, visitors: 0 };
    p.visitors++;
    pages.set(path, p);
  }

  // Funnel: visitors today → saw a part → started a quote or checkout → leads → won.
  const sessionsWith = (types: string[]) => new Set(todayByType.filter((r) => types.includes(r.type)).map((r) => r.sessionId)).size;
  const funnel = [
    { label: "Visitors", value: visitsToday },
    { label: "Viewed a part", value: sessionsWith(["part_view"]) },
    { label: "Started a quote or checkout", value: sessionsWith(["quote_start", "checkout_start"]) },
    { label: "Leads", value: leadsToday, href: "/admin/leads?range=today" },
    { label: "Won", value: wonToday, href: "/admin/leads?view=won&range=today" },
  ];

  // Top viewed parts today, with the prices those pages showed (RefView).
  const refs = topRefs.map((r) => r.ref!).filter(Boolean);
  const [views, titles] = await Promise.all([
    refs.length ? db.refView.findMany({ where: { ref: { in: refs } }, orderBy: { lastSeen: "desc" } }) : [],
    refs.length ? db.siteEvent.findMany({ where: { ref: { in: refs }, type: "part_view", createdAt: { gte: today } }, distinct: ["ref"], orderBy: { createdAt: "desc" }, select: { ref: true, path: true, meta: true } }) : [],
  ]);
  const topParts = topRefs.map((r) => {
    const v = views.find((x) => x.ref === r.ref);
    const t = titles.find((x) => x.ref === r.ref);
    const prices = ((v?.prices as unknown as { price: number }[]) ?? []).map((p) => p.price);
    return {
      ref: r.ref!,
      views: r._count._all,
      title: v?.title || String((t?.meta as Meta)?.title || r.ref),
      path: v?.path || (t ? pagePath(t.path) : "/"),
      prices,
    };
  });

  // Feed: the last 50 events with leads mixed in (newest first).
  const oldest = events.at(-1)?.createdAt ?? new Date(Date.now() - 86400_000);
  const feed = [
    ...events.map((e) => ({ kind: "event" as const, id: e.id, at: e.createdAt, type: e.type, text: describeEvent(e), path: pagePath(e.path) })),
    ...leads
      .filter((l) => l.createdAt >= oldest || events.length < 50)
      .map((l) => ({ kind: "lead" as const, id: l.id, at: l.createdAt, type: "lead", text: `New lead ${l.ref}: ${l.name}${l.vehicle ? `, ${l.vehicle}` : ""}${l.partType ? ` ${l.partType.toLowerCase()}` : ""}`, path: `/admin/leads/${l.id}` })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, 60)
    .map((f) => ({ ...f, fresh: Date.now() - f.at.getTime() < 15_000 }));

  return {
    now: latest.size,
    visitsToday,
    feed,
    pagesNow: [...pages.values()].sort((a, b) => b.visitors - a.visitors).slice(0, 12),
    funnel,
    topParts,
  };
}
