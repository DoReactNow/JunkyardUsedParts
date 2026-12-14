// Stock numbers: every product page shows one ("Stock No. JU-1A2B3C"; "ref" in the code). Listed parts store
// theirs as stockNo; the priced options pages (/parts/options) derive theirs from the vehicle, and their
// prices are recalculated from current inventory, so they can change after a customer sees them.
// recordRefView() keeps each distinct set of prices a ref has shown, with dates, so a price a customer
// quotes can be checked; findRef() finds the page for a ref.
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { stockNosIn } from "./inbound-rules";
import { partUrl } from "./inventory";
import { unitOptions, listedOptions, type UnitOption } from "./unit-options";

/** "ju 1a2b3c", "JU1A2B3C", "Stock No. ju-1001" → "JU-1A2B3C" / "JU-1001". Other text (a slug) is kept as typed. */
export function normalizeRef(raw: string) {
  const s = raw.trim().replace(/^(?:ref|stock)\b\.?\s*(?:no\b|number\b|num\b)?[.:#\s]*/i, "").replace(/^#/, "").trim();
  const jg = s.replace(/\s+/g, "").match(/^JU-?([0-9A-Z]{3,8}(?:-[0-9])?)$/i);
  if (jg) return `JU-${jg[1].toUpperCase()}`;
  return s.replace(/\s+/g, "");
}

export const looksLikeRef = (q: string) => /^JU-[0-9A-Z]{3,8}(-[0-9])?$/.test(normalizeRef(q));

/** The ref as typed, then without a checkout tier suffix ("JU-1A2B3C-2" is tier 2 of JU-1A2B3C). */
const candidates = (ref: string) => [...new Set([ref, ref.replace(/^(JU-[0-9A-Z]{3,8})-[0-9]$/, "$1")])];

type Shown = { label: string; price: number; miles: number };

/** Remember what this page showed for its ref. Never throws; a failed write must not break the page. */
export function recordRefView(ref: string, path: string, title: string, options: UnitOption[] | null) {
  const prices: Shown[] = (options ?? []).map((o) => ({ label: o.label, price: o.price, miles: o.miles }));
  const priceKey = prices.map((p) => p.price).join("/");
  const now = new Date();
  db.refView
    .upsert({
      where: { ref_priceKey: { ref, priceKey } },
      create: { ref, priceKey, path, title, prices: prices as unknown as Prisma.InputJsonValue },
      update: { views: { increment: 1 }, lastSeen: now, path, title },
    })
    .catch((e) => console.error("[refs] could not record view", ref, e));
}

/** The part with this stock number or slug, and every set of prices the ref has shown (newest first). */
export async function findRef(raw: string) {
  const typed = normalizeRef(raw);
  if (!typed) return null;
  for (const ref of candidates(typed)) {
    const part = await db.part.findFirst({
      where: { OR: [{ stockNo: { equals: ref, mode: "insensitive" } }, { slug: ref.toLowerCase() }] },
    });
    // The page shows the stock number when there is one, the slug otherwise.
    const shown = part ? part.stockNo || part.slug : ref;
    const views = await db.refView.findMany({ where: { ref: { equals: shown, mode: "insensitive" } }, orderBy: { lastSeen: "desc" }, take: 50 });
    if (!part && !views.length) continue;
    return {
      ref: shown,
      part,
      path: part ? partUrl(part) : views[0].path,
      views: views.map((v) => ({ ...v, prices: v.prices as unknown as Shown[] })),
    };
  }
  return null;
}

/** What the ref's page would show right now. */
export async function currentPrices(found: NonNullable<Awaited<ReturnType<typeof findRef>>>): Promise<Shown[] | null> {
  if (found.part) {
    if (found.part.status !== "available") return null;
    return listedOptions(found.part).map((o) => ({ label: o.label, price: o.price, miles: o.miles }));
  }
  const sp = new URL(found.path, "https://x").searchParams;
  const year = parseInt(sp.get("year") || "", 10);
  const [make, model, partType, spec] = ["make", "model", "type", "spec"].map((k) => sp.get(k) || "");
  if (!year || !make || !model || !partType || !spec) return null;
  return (await unitOptions({ year, make, model, partType, spec }))?.map((o) => ({ label: o.label, price: o.price, miles: o.miles })) ?? null;
}

/** Every stock number in a piece of text ("Stock No. JU-9CFE97", "JU1001"), normalized, in order. */
export function refsIn(text: string) {
  const out: string[] = stockNosIn(text);
  // "JU-9CFE97", "JU1001", "jg 1002"; the code must contain a digit, so "JU Gold" is not a ref.
  for (const m of text.matchAll(/\bJU[\s-]?(?=[A-Z]*\d)[0-9A-Z]{4,8}(?:-[0-9])?\b/gi)) {
    const ref = normalizeRef(m[0]).replace(/^(JU-[0-9A-Z]{3,8})-[0-9]$/, "$1");
    if (!out.includes(ref)) out.push(ref);
  }
  return out;
}

/**
 * An options-page ref seen before views were recorded: rebuild it from the vehicle. The ref is a hash
 * of year|make|model|type|spec with the model spelled as the finder offered it, so try every finder
 * model for that make and year (and the vehicle's own spelling) with every spec.
 */
export async function resolveOptionsRef(ref: string, veh: { year: number; make: string; model: string }, types = ["Engine", "Transmission"]) {
  const { makesForYear, modelsForYear } = await import("./vehicles");
  const { normMake, typeWhere } = await import("./inventory");
  const { specsFor } = await import("./specs");
  const { unitRef } = await import("./unit-options");
  const make = makesForYear(veh.year).find((m) => normMake(m) === normMake(veh.make)) ?? veh.make;
  for (const partType of types) {
    const finder = await modelsForYear(make, veh.year, typeWhere(partType)).catch(() => []);
    const models = [...new Set([veh.model, ...finder.map((m) => m.name)])];
    for (const model of models) {
      for (const spec of specsFor(veh.year, make, model, partType)) {
        const v = { year: veh.year, make, model, partType, spec };
        if (unitRef(v) === ref) return { ...v, path: `/parts/options?${new URLSearchParams({ year: String(veh.year), make, model, type: partType, spec })}` };
      }
    }
  }
  return null;
}
