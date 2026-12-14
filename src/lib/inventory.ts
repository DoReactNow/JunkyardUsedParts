import type { Part } from "@prisma/client";
import { db } from "./db";
import type { DecodedVehicle } from "./vin";
import { fitOf, type FitVehicle } from "./vin-fit";

const MAKE_ALIASES: Record<string, string> = { chevy: "chevrolet", vw: "volkswagen", "mercedes": "mercedes-benz" };

export function normMake(m: string) {
  const k = m.trim().toLowerCase();
  return MAKE_ALIASES[k] || k;
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 90);
}

export type Match = { part: Part; score: number; reasons: string[] };

export const MAIN_TYPES = ["Engine", "Transmission"];

/** Prisma filter for a part-type filter value; "Other" means anything but engines/transmissions. */
export function typeWhere(type?: string | null) {
  if (!type) return {};
  if (type === "Other") return { partType: { notIn: MAIN_TYPES } };
  return { partType: type };
}

/**
 * Finds available units that fit a vehicle, best fit first and units with a price ahead of those without.
 * Looks through every listing for that year and make (see vin-fit.ts for the rules). A model with the exact
 * name hides its longer-named relatives ("Transit" → no "Transit Connect"). Staff still confirm fitment by VIN.
 */
export async function findMatches(opts: {
  year?: number | null;
  make?: string;
  model?: string;
  partType?: string | null;
  vehicle?: DecodedVehicle | null;
  limit?: number;
}): Promise<Match[]> {
  const year = opts.vehicle?.year ?? opts.year ?? null;
  const make = opts.vehicle?.make ?? opts.make ?? "";
  if (!year || !make) return [];
  // A typed vehicle can carry its engine size in the model ("F150 5.0L").
  const typed = opts.model ?? "";
  const vehicle: FitVehicle = opts.vehicle ?? {
    make,
    model: typed.replace(/\b\d{1,2}\.\d\s*L?\b/gi, " ").trim(),
    displacementL: typed.match(/\b(\d{1,2}\.\d)\s*L?\b/i)?.[1],
  };

  const { makeWhere } = await import("./vehicles"); // loaded here: vehicles.ts imports this file
  // Ram trucks are filed under Dodge and Ram, and VINs use either name.
  const ramTruck = normMake(make) === "dodge" && /^ram\b/i.test(vehicle.model);
  const candidates = await db.part.findMany({
    where: { status: "available", year, ...typeWhere(opts.partType), ...(ramTruck ? { make: { in: ["Dodge", "Ram"] } } : makeWhere(normMake(make))) },
  });

  const fits = candidates.flatMap((part) => {
    const fit = fitOf(vehicle, part);
    return fit ? [{ part, ...fit }] : [];
  });
  const exact = fits.filter((f) => f.exact);
  return (exact.length ? exact : fits)
    .sort((a, b) => b.score - a.score || Number(b.part.price > 0) - Number(a.part.price > 0) || a.part.price - b.part.price)
    .slice(0, opts.limit ?? 6)
    .map(({ part, score, reasons }) => ({ part, score, reasons }));
}

/** Distinct values for the Year → Make → Model → Part finder. */
export async function finderOptions(q: { partType?: string; year?: number; make?: string }) {
  const where = {
    status: "available",
    ...typeWhere(q.partType),
    ...(q.year ? { year: q.year } : {}),
  };
  if (!q.year) {
    const rows = await db.part.findMany({ where, distinct: ["year"], select: { year: true }, orderBy: { year: "desc" } });
    return rows.map((r) => String(r.year));
  }
  if (!q.make) {
    const rows = await db.part.findMany({ where, distinct: ["make"], select: { make: true }, orderBy: { make: "asc" } });
    return rows.map((r) => r.make);
  }
  const rows = await db.part.findMany({
    where: { ...where, make: q.make },
    distinct: ["model"],
    select: { model: true },
    orderBy: { model: "asc" },
  });
  return rows.map((r) => r.model);
}

export function partUrl(p: Pick<Part, "slug">) {
  return `/parts/${p.slug}`;
}

/** Engine size from a spec line ("AT, 2.7L" → "2.7L"), when it states one. */
export const displacement = (spec: string) => spec.match(/\b(\d{1,2}\.\d)\s*L\b/i)?.[1]?.concat("L") ?? null;

/**
 * What the part is, in the words people search with: "Automatic Transmission" rather than the supplier's "AT",
 * "2.5L Engine" rather than "Engine". Falls back to the plain part type.
 */
export function partTypeLabel(partType: string, spec: string) {
  if (partType === "Transmission") {
    if (/\bCVT\b/i.test(spec)) return "CVT Transmission";
    if (/^\s*(AT\b|automatic)/i.test(spec)) return "Automatic Transmission";
    if (/^\s*(MT\b|manual)/i.test(spec)) return "Manual Transmission";
    return "Transmission";
  }
  if (partType === "Engine") {
    const size = displacement(spec);
    return size ? `${size} Engine` : "Engine";
  }
  return partType;
}

export function money(n: number) {
  return `$${n.toLocaleString("en-US")}`;
}

/** A listing's price for people to read. Units without a price are stored as 0; they must never show as "$0". */
export const priceOr = (n: number, none = "Call for price") => (n > 0 ? money(n) : none);

export function partLine(p: Part) {
  const bits = [`${p.year} ${p.make} ${p.model} ${p.partType}`, p.spec, p.mileage ? `${p.mileage.toLocaleString()} mi` : ""]
    .filter(Boolean)
    .join(" · ");
  return `${bits} — ${priceOr(p.price)}`;
}

/** "3 months" → "3-month" (for "a 3-month warranty") */
export function warrantyAdj(w: string) {
  return w.replace(/(\d+)\s*months?/i, "$1-month").replace(/(\d+)\s*years?/i, "$1-year");
}
