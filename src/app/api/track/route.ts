import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { EVENT_TYPES, pruneSiteEvents, sourceLabel } from "@/lib/site-events";

// Website activity beacon from <SiteTracker />. Stores no IP address and no personal data.
const Body = z.object({
  type: z.enum(EVENT_TYPES),
  path: z.string().min(1).max(300),
  ref: z.string().max(40).optional().nullable(),
  sessionId: z.string().regex(/^[0-9a-z]{8,40}$/i),
  source: z.string().max(260).optional().nullable(),
  meta: z.record(z.string(), z.unknown()).optional(),
});

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|python|curl|wget|httpclient|okhttp|axios|node-fetch|go-http|java\/|facebookexternalhit|monitor|uptime|scan/i;
const META_KEYS = ["q", "count", "title", "price", "vehicle", "matches", "label", "placement", "type"];

// Best-effort limit per visitor session (resets when the server restarts).
const recent = new Map<string, number[]>();
function limited(sessionId: string) {
  const now = Date.now();
  const hits = (recent.get(sessionId) || []).filter((t) => now - t < 5 * 60_000);
  hits.push(now);
  recent.set(sessionId, hits);
  if (recent.size > 5000) for (const [k, v] of recent) if (now - (v.at(-1) ?? 0) > 5 * 60_000) recent.delete(k);
  return hits.length > 60;
}

/** Keeps only small, known facts; long digit runs (a phone number typed in a search) are blanked. */
function cleanMeta(meta: Record<string, unknown> = {}) {
  const out: Record<string, string | number> = {};
  for (const k of META_KEYS) {
    const v = meta[k];
    if (typeof v === "number" && Number.isFinite(v)) out[k] = Math.round(v);
    else if (typeof v === "string" && v.trim()) out[k] = v.trim().replace(/\d[\d\s().-]{6,}\d/g, "…").replace(/\S+@\S+/g, "…").slice(0, 120);
  }
  return out;
}

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") || "";
  if (!ua || BOT.test(ua)) return new NextResponse(null, { status: 204 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 400 });
  const b = parsed.data;
  if (!b.path.startsWith("/") || b.path.startsWith("/admin") || b.path.startsWith("/api")) return new NextResponse(null, { status: 204 });
  if (limited(b.sessionId)) return new NextResponse(null, { status: 429 });

  await db.siteEvent.create({
    data: {
      type: b.type,
      path: b.path,
      ref: b.ref || null,
      sessionId: b.sessionId,
      source: sourceLabel(b.source),
      device: /Mobi|Android|iPhone|iPad|iPod/i.test(ua) ? "mobile" : "desktop",
      meta: cleanMeta(b.meta),
    },
  });
  pruneSiteEvents();
  return new NextResponse(null, { status: 204 });
}
