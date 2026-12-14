// Pages for a specific engine or transmission: /used-engines/code/lmg, /used-engines/code/5-7-hemi,
// /used-transmissions/code/4l60e. Built only from data we have: the codes in our own listings' specs, and
// the vehicles that list the same code in src/data/specs.json. A code gets a page only when enough units are listed.
//
// Three kinds of engine "code":
//  - GM RPO option codes written in the spec ("opt LMG")
//  - Toyota and Nissan engine codes written in the spec ("2AZFE engine", "VQ40DE")
//  - named engine families that the spec doesn't spell out but make + year + displacement decide
//    (a 2012 Ram 5.7L is a HEMI; a 2015 F-150 5.0L is a Coyote). See FAMILIES.
import data from "@/data/specs.json";
import { db } from "./db";
import { KINDS, type Kind } from "./catalog";
import { modelSlug, normalizeModel } from "./models";
import { CATALOG_TTL, cached } from "./memo";

/** Fewer listed units than this: no page (404), so every code page has real inventory on it. */
export const MIN_CODE_LISTINGS = 3;

// Transmission model codes: 4L60E, 6R80, 5R110W, 4R70W …
const TRANS_CODE = /\b(\d[A-Z]\d{2,3}[A-Z]{0,2})\b/i;
// GM engine RPO codes as the specs write them: "5.3L, VIN 0 (8th digit), opt LMG"
const ENGINE_CODE = /\bopt\.?\s*(L[A-Z0-9]{2})\b/i;
// Toyota engine codes: "2AZFE", "1GR-FE", "4GRFSE", "2ARFXE"
const TOYOTA_CODE = /\b(\d[A-Z]{2})-?(F[A-Z]{1,3}|G[A-Z]{1,2})\b/;
// Nissan engine codes: "VQ40DE", "QR25DE", "KA24E", "MR16DDT"
const NISSAN_CODE = /\b([A-Z]{2}\d{2}[DE][A-Z]{0,3})\b/;
const TOYOTA = ["Toyota", "Lexus", "Scion"];
const NISSAN = ["Nissan", "Infiniti"];
const MOPAR = ["Dodge", "Ram", "Chrysler", "Jeep"];

const SIZE = /\b(\d\.\d)\s*L\b/i;
const litres = (spec: string) => spec.match(SIZE)?.[1] ?? null;
const isDiesel = (spec: string) => /diesel/i.test(spec);
// "w/o turbo", "without turbo" and "non-turbo" are the opposite.
const isTurbo = (spec: string) => /ecoboost/i.test(spec) || /\bturbo/i.test(spec.replace(/\b(w\/o|without|non)[\s-]*turbo\w*/gi, ""));

type Family = {
  id: string; // URL id, upper case: "5-7-HEMI" → /used-engines/code/5-7-hemi
  name: string; // "5.7L HEMI V8"
  short: string; // for product titles: "5.7L HEMI"
  match: (make: string, year: number, spec: string) => boolean;
  about: string;
};

/**
 * Engine families by make, year and displacement. Only families where those three decide the engine
 * with no exceptions in the years given; anything ambiguous (Mopar 2.4L, Dodge 5.2L) is left out.
 */
export const FAMILIES: Family[] = [
  {
    id: "5-7-HEMI", name: "5.7L HEMI V8", short: "5.7L HEMI",
    match: (m, y, s) => MOPAR.includes(m) && litres(s) === "5.7" && y >= 2003,
    about: "Chrysler's 5.7L HEMI V8 has powered Ram pickups since 2003, plus the Dodge Charger, Challenger, Durango and Magnum, the Chrysler 300C and the Jeep Grand Cherokee and Commander. Later engines add cylinder deactivation (MDS) and variable cam timing (VVT), and those parts change by year, so the 8th character of your VIN decides which one fits.",
  },
  {
    id: "6-4-HEMI", name: "6.4L HEMI V8 (392)", short: "6.4L HEMI",
    match: (m, y, s) => MOPAR.includes(m) && litres(s) === "6.4" && y >= 2011 && !isDiesel(s),
    about: "Chrysler's 6.4L (392 cubic inch) HEMI V8 arrived in 2011 in the SRT and Scat Pack Chargers and Challengers, the Chrysler 300 SRT and the Jeep Grand Cherokee SRT, and later went into Ram 2500 and 3500 pickups, the Durango SRT and the Wrangler 392. Truck and car versions differ, so we match yours by VIN.",
  },
  {
    id: "3-6-PENTASTAR", name: "3.6L Pentastar V6", short: "3.6L Pentastar",
    match: (m, y, s) => MOPAR.includes(m) && litres(s) === "3.6" && y >= 2011,
    about: "Chrysler's 3.6L Pentastar V6 arrived in 2011 and went into the Jeep Wrangler and Grand Cherokee, the Ram 1500 and ProMaster, the Dodge Charger, Challenger, Durango, Journey and Grand Caravan, and the Chrysler 300, 200, Town & Country and Pacifica. Later engines were revised internally, so we match the exact one to your VIN before it ships.",
  },
  {
    id: "4-7-POWERTECH", name: "4.7L PowerTech V8", short: "4.7L V8",
    match: (m, y, s) => MOPAR.includes(m) && litres(s) === "4.7" && y >= 1999 && y <= 2013,
    about: "Chrysler's 4.7L PowerTech V8 went into the Jeep Grand Cherokee and Commander and the Dodge Dakota, Durango and Ram 1500 from 1999 to 2013. The 2008-up High Output version has different heads and internals, so your VIN decides which one fits.",
  },
  {
    id: "3-7-POWERTECH", name: "3.7L PowerTech V6", short: "3.7L V6",
    match: (m, y, s) => MOPAR.includes(m) && litres(s) === "3.7" && y >= 2002 && y <= 2012,
    about: "Chrysler's 3.7L PowerTech V6, a six-cylinder relative of the 4.7L V8, went into the Jeep Liberty, Grand Cherokee and Commander and the Dodge Dakota, Durango, Nitro and Ram 1500 from 2002 to 2012.",
  },
  {
    id: "5-9-CUMMINS", name: "5.9L Cummins Diesel", short: "5.9L Cummins",
    match: (m, y, s) => ["Dodge", "Ram"].includes(m) && litres(s) === "5.9" && isDiesel(s),
    about: "The 5.9L Cummins inline-six turbo diesel powered Dodge Ram 2500 and 3500 pickups from 1989 to 2007. The 12-valve, 24-valve and 2003-up common-rail versions are different engines, so your VIN decides which one fits.",
  },
  {
    id: "6-7-CUMMINS", name: "6.7L Cummins Diesel", short: "6.7L Cummins",
    match: (m, y, s) => ["Dodge", "Ram"].includes(m) && litres(s) === "6.7" && isDiesel(s),
    about: "The 6.7L Cummins inline-six turbo diesel has powered Ram 2500 and 3500 pickups since the 2007.5 model year. Emissions equipment and output changed over the years, so we match the exact engine to your VIN.",
  },
  {
    id: "JEEP-4-0", name: "Jeep 4.0L Inline-6", short: "4.0L I6",
    match: (m, y, s) => m === "Jeep" && litres(s) === "4.0" && y <= 2006,
    about: "Jeep's 4.0L inline-six went into the Wrangler, Cherokee, Comanche and Grand Cherokee until 2006. Distributor and coil-on-plug versions differ, so your VIN decides which one fits.",
  },
  {
    id: "5-4-TRITON", name: "5.4L Triton V8", short: "5.4L Triton",
    match: (m, y, s) => ["Ford", "Lincoln"].includes(m) && litres(s) === "5.4" && y >= 1997 && y <= 2014 && !isDiesel(s),
    about: "Ford's 5.4L Triton V8, part of the Modular engine family, ran in the F-150, F-250 and F-350 Super Duty, Expedition, E-Series vans and Lincoln Navigator from 1997 to 2014. Two-valve and three-valve versions use different heads and timing parts, and the 1999–2004 Navigator used a four-valve DOHC version, so your VIN decides which one fits.",
  },
  {
    id: "4-6-MODULAR", name: "4.6L Modular V8", short: "4.6L V8",
    match: (m, y, s) => ["Ford", "Lincoln", "Mercury"].includes(m) && litres(s) === "4.6" && y >= 1991 && y <= 2014,
    about: "Ford's 4.6L Modular V8 served from 1991 to 2014 in the Crown Victoria, Grand Marquis, Town Car, Mustang GT, F-150, Explorer, Mountaineer and E-Series. Two-, three- and four-valve versions exist, with different heads and timing, so your VIN decides which one fits.",
  },
  {
    id: "6-8-TRITON-V10", name: "6.8L Triton V10", short: "6.8L V10",
    match: (m, y, s) => m === "Ford" && litres(s) === "6.8" && y >= 1997,
    about: "Ford's 6.8L Triton V10 went into F-250 to F-550 Super Duty trucks, the Excursion and E-Series vans. The early two-valve and the later three-valve versions differ, so your VIN decides which one fits.",
  },
  {
    id: "5-0-COYOTE", name: "5.0L Coyote V8", short: "5.0L Coyote",
    match: (m, y, s) => m === "Ford" && litres(s) === "5.0" && y >= 2011,
    about: "Ford's 5.0L Coyote V8 has powered the Mustang GT and F-150 since 2011. Each generation (2011, 2015 and 2018) changed the internals and engine management, so we match the exact engine to your VIN.",
  },
  {
    id: "3-5-ECOBOOST", name: "3.5L EcoBoost V6", short: "3.5L EcoBoost",
    match: (m, y, s) => ["Ford", "Lincoln"].includes(m) && litres(s) === "3.5" && y >= 2010 && isTurbo(s),
    about: "Ford's 3.5L EcoBoost twin-turbo V6 arrived in 2010 and went into the F-150, Expedition, Explorer, Flex, Taurus SHO, Transit and Lincoln Navigator and MKT. The second generation (2017-up F-150) is a different engine from the first, so we match yours by VIN.",
  },
  {
    id: "2-7-ECOBOOST", name: "2.7L EcoBoost V6", short: "2.7L EcoBoost",
    match: (m, y, s) => ["Ford", "Lincoln"].includes(m) && litres(s) === "2.7" && y >= 2015,
    about: "Ford's 2.7L EcoBoost twin-turbo V6 has gone into the F-150 since 2015, and into the Edge, Fusion Sport, Bronco and some Lincolns. First- and second-generation engines differ, so we match yours by VIN.",
  },
  {
    id: "FORD-4-0-V6", name: "Ford 4.0L V6", short: "4.0L V6",
    match: (m, y, s) => ["Ford", "Mercury", "Mazda"].includes(m) && litres(s) === "4.0",
    about: "Ford's 4.0L V6 came in two designs: the pushrod (OHV) engine in the Ranger, Aerostar and early Explorer, and the overhead-cam (SOHC) engine in the Explorer, Mountaineer, Ranger and 2005–2010 Mustang. They aren't interchangeable, so your VIN decides which one fits.",
  },
  {
    id: "6-7-POWER-STROKE", name: "6.7L Power Stroke Diesel", short: "6.7L Power Stroke",
    match: (m, y, s) => m === "Ford" && litres(s) === "6.7" && isDiesel(s),
    about: "Ford's 6.7L Power Stroke diesel V8 has powered F-250, F-350 and F-450 Super Duty trucks since 2011. Output and emissions parts changed over the years, so we match the exact engine to your VIN.",
  },
  {
    id: "6-4-POWER-STROKE", name: "6.4L Power Stroke Diesel", short: "6.4L Power Stroke",
    match: (m, y, s) => m === "Ford" && litres(s) === "6.4" && isDiesel(s),
    about: "Ford's 6.4L Power Stroke diesel V8 was used in 2008–2010 F-250, F-350 and F-450 Super Duty trucks.",
  },
  {
    id: "6-0-POWER-STROKE", name: "6.0L Power Stroke Diesel", short: "6.0L Power Stroke",
    match: (m, y, s) => m === "Ford" && litres(s) === "6.0" && isDiesel(s),
    about: "Ford's 6.0L Power Stroke diesel V8 was used in 2003–2007 Super Duty trucks, the Excursion and E-Series vans.",
  },
  {
    id: "7-3-POWER-STROKE", name: "7.3L Power Stroke Diesel", short: "7.3L Power Stroke",
    match: (m, y, s) => m === "Ford" && litres(s) === "7.3" && isDiesel(s) && y <= 2003,
    about: "Ford's 7.3L Power Stroke diesel V8 was used in 1994–2003 Ford trucks, the Excursion and E-Series vans.",
  },
  {
    id: "HONDA-J35", name: "Honda J35 3.5L V6", short: "3.5L J35",
    match: (m, y, s) => litres(s) === "3.5" && (m === "Honda" || (m === "Acura" && y >= 2005)),
    about: "Honda's J35 3.5L V6 has gone into the Odyssey, Pilot, Ridgeline and Accord V6, and the Acura MDX, TL and RL. Versions with and without Variable Cylinder Management (VCM) differ, so your VIN decides which one fits.",
  },
  {
    id: "HONDA-K24", name: "Honda K24 2.4L", short: "2.4L K24",
    match: (m, y, s) => ["Honda", "Acura"].includes(m) && litres(s) === "2.4" && y >= 2002,
    about: "Honda's K24 2.4L four-cylinder has gone into the CR-V, Accord, Element, Civic Si and Crosstour, and the Acura TSX and ILX, since 2002. Later direct-injection versions differ from earlier engines, so your VIN decides which one fits.",
  },
];
const FAMILY_BY_ID = new Map(FAMILIES.map((f) => [f.id, f]));

/**
 * The code page a spec belongs to, upper case (LMG, 4L60E, 2AZ-FE, 5-7-HEMI), or null.
 * Make and year are needed for Toyota/Nissan codes and engine families; without them only GM and
 * transmission codes are found.
 */
export function codeOf(kind: Kind, spec: string, make?: string, year?: number) {
  if (kind === "used-transmissions") return spec.match(TRANS_CODE)?.[1].toUpperCase() ?? null;
  const gm = spec.match(ENGINE_CODE);
  if (gm) return gm[1].toUpperCase();
  if (!make) return null;
  if (TOYOTA.includes(make)) {
    const t = spec.match(TOYOTA_CODE);
    return t ? `${t[1]}-${t[2]}`.toUpperCase() : null;
  }
  if (NISSAN.includes(make)) return spec.match(NISSAN_CODE)?.[1].toUpperCase() ?? null;
  if (!year) return null;
  return FAMILIES.find((f) => f.match(make, year, spec))?.id ?? null;
}

export type CodeType = "gm" | "toyota" | "nissan" | "family" | "transmission";
export function codeType(kind: Kind, code: string): CodeType {
  if (kind === "used-transmissions") return "transmission";
  if (FAMILY_BY_ID.has(code)) return "family";
  if (/^\d[A-Z]{2}-/.test(code)) return "toyota";
  if (/^L[A-Z0-9]{2}$/.test(code)) return "gm";
  return "nissan";
}

/** Display name: "GM 5.3L LMG", "5.7L HEMI V8", "2.4L 2AZ-FE", "4L60E". */
export function codeName(kind: Kind, code: string, size: string | null) {
  const t = codeType(kind, code);
  const l = size ? `${size}L ` : "";
  if (t === "family") return FAMILY_BY_ID.get(code)!.name;
  if (t === "gm") return `GM ${l}${code}`;
  if (t === "toyota") return `Toyota ${l}${code}`;
  if (t === "nissan") return `Nissan ${l}${code}`;
  return code;
}

/** Short name for product titles: "5.7L HEMI", "5.3L LMG", "2.4L 2AZ-FE". */
export function codeShort(kind: Kind, code: string, size: string | null) {
  if (kind === "used-transmissions") return code;
  const fam = FAMILY_BY_ID.get(code);
  if (fam) return fam.short;
  return `${size ? `${size}L ` : ""}${code}`;
}

/** The intro paragraph on a code page. */
export function codeAbout(kind: Kind, code: string, size: string | null) {
  const t = codeType(kind, code);
  const l = size ? `${size}-liter ` : "";
  if (t === "family") return `${FAMILY_BY_ID.get(code)!.about} Send us your VIN and we confirm the exact engine before anything ships.`;
  if (t === "gm") return `${code} is GM's option code for this ${l}engine. It's printed on the Service Parts Identification label (usually in the glove box), and the 8th character of the VIN narrows it down. Send us your VIN and we confirm the exact engine before anything ships.`;
  if (t === "toyota") return `${code} is Toyota's code for this ${l}engine, used in Toyota, Lexus and Scion models. It's cast or stamped on the engine block, and on most models the 5th character of the VIN identifies it. Send us your VIN and we confirm the exact engine before anything ships.`;
  if (t === "nissan") return `${code} is Nissan's code for this ${l}engine, used in Nissan and Infiniti models. It's stamped on the engine block, and the 4th character of the VIN identifies it. Send us your VIN and we confirm the exact engine before anything ships.`;
  return `The ${code} comes in several versions (2WD or 4WD, different bell housings and gear ratios), so the model name alone isn't enough. Send us your VIN and we match the exact ${code} your vehicle needs before it ships.`;
}

export const codePath = (kind: Kind, code: string) => `/${kind}/code/${code.toLowerCase()}`;

/** `top` holds the ids of the listings a code page shows, so the page never has to scan the catalog itself. */
export type CodeFacet = { code: string; count: number; from: number; to: number; size: string | null; updated: Date; makes: string[]; top: string[] };
export const CODE_PAGE_LISTINGS = 24;
const SCAN_BATCH = 4000;

/** Every code with at least MIN_CODE_LISTINGS listed units, most units first. */
// codesFor scans every listing of a kind (tens of thousands of rows): cached, refreshed in the background.
export function codesFor(kind: Kind): Promise<CodeFacet[]> {
  return cached(`codes:${kind}`, CATALOG_TTL, () => computeCodes(kind));
}

async function computeCodes(kind: Kind): Promise<CodeFacet[]> {
  type Acc = { count: number; from: number; to: number; updated: Date; sizes: Map<string, number>; makes: Set<string>; top: { id: string; price: number }[] };
  const by = new Map<string, Acc>();
  // Priced units first (cheapest up), then units priced by text (stored as 0).
  const rank = (a: { price: number }, b: { price: number }) => Number(b.price > 0) - Number(a.price > 0) || a.price - b.price;
  // In batches: tens of thousands of rows at once would take most of the container's memory.
  for (let cursor: string | undefined; ; ) {
    const rows = await db.part.findMany({
      where: { status: "available", partType: KINDS[kind].partType },
      select: { id: true, spec: true, make: true, year: true, price: true, updatedAt: true },
      orderBy: { id: "asc" },
      take: SCAN_BATCH,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    for (const r of rows) {
      const code = codeOf(kind, r.spec, r.make, r.year);
      if (!code) continue;
      const f = by.get(code) ?? by.set(code, { count: 0, from: r.price || Infinity, to: r.price, updated: r.updatedAt, sizes: new Map(), makes: new Set(), top: [] }).get(code)!;
      f.top.push({ id: r.id, price: r.price });
      if (f.top.length > 500) f.top = f.top.sort(rank).slice(0, CODE_PAGE_LISTINGS);
      if (r.updatedAt > f.updated) f.updated = r.updatedAt;
      f.count++;
      f.makes.add(r.make);
      if (r.price > 0) f.from = Math.min(f.from, r.price);
      f.to = Math.max(f.to, r.price);
      const size = r.spec.match(SIZE)?.[1];
      if (size) f.sizes.set(size, (f.sizes.get(size) ?? 0) + 1);
    }
    if (rows.length < SCAN_BATCH) break;
    cursor = rows[rows.length - 1].id;
  }
  return [...by.entries()]
    .filter(([, f]) => f.count >= MIN_CODE_LISTINGS)
    .map(([code, f]) => ({ code, count: f.count, from: Number.isFinite(f.from) ? f.from : 0, to: f.to, updated: f.updated, size: [...f.sizes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null, makes: [...f.makes], top: f.top.sort(rank).slice(0, CODE_PAGE_LISTINGS).map((t) => t.id) }))
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
}

/**
 * The listings a code page shows. Loads only those rows: this used to read every listing of the kind on each
 * visit, which took more memory than the container has and could stop the whole site.
 */
export async function listingsForCode(facet: CodeFacet) {
  const rows = await db.part.findMany({ where: { id: { in: facet.top }, status: "available" } });
  const at = new Map(facet.top.map((id, i) => [id, i]));
  return rows.sort((a, b) => at.get(a.id)! - at.get(b.id)!);
}

// Makes that can use a code family. The spec data has a few rows filed under the wrong make
// (Chevy G20 van specs under "Infiniti G20"), so a GM or Ford code only lists vehicles from that family.
const GM = ["Chevrolet", "GMC", "Cadillac", "Buick", "Pontiac", "Oldsmobile", "Saturn", "Hummer", "Isuzu", "Saab"];
const FORD = ["Ford", "Lincoln", "Mercury", "Mazda"];
function familyOf(kind: Kind, code: string): string[] | null {
  if (kind === "used-engines") return codeType(kind, code) === "gm" ? GM : null; // GM RPO engine codes; families check make themselves
  if (/^\d[LT]\d/.test(code)) return GM; // 4L60E, 6L80, 6T70 …
  if (/^\d[RF]\d/.test(code)) return FORD; // 4R70W, 6R80, 5R110W, 6F35 …
  return null;
}

// GM twins sold under one brand only; the spec data sometimes lists them under the other.
const ONE_BRAND: Record<string, string> = {
  s10: "Chevrolet", silverado: "Chevrolet", express: "Chevrolet", tahoe: "Chevrolet", avalanche: "Chevrolet",
  sonoma: "GMC", sierra: "GMC", savana: "GMC", yukon: "GMC", jimmy: "GMC",
};
const wrongBrand = (make: string, model: string) => {
  const owner = ONE_BRAND[model.split(" ")[0].toLowerCase()];
  return owner !== undefined && owner !== make;
};

/** "Truck-Silverado 1500 (1999 Up)" / "Suburban-1500" / "Ford F150 Raptor" → a clean model name. */
function cleanSpecModel(make: string, model: string) {
  const s = model
    .replace(new RegExp(`^${make}\\s+`, "i"), "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/([A-Za-z]{3,})-(?=[A-Za-z0-9])/g, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
  return normalizeModel(make, s);
}

type Entry = { e?: string[]; t?: string[] };
const SPECS = data as Record<string, Record<string, Record<string, Entry>>>;
const vehicleCache = new Map<string, { make: string; model: string; from: number; to: number }[]>();

/** Vehicles that list this code in the spec data, with their model-year range. */
export function vehiclesWithCode(kind: Kind, code: string) {
  const key = `${kind}|${code}`;
  const hit = vehicleCache.get(key);
  if (hit) return hit;
  const slot = kind === "used-engines" ? "e" : "t";
  const family = familyOf(kind, code);
  const by = new Map<string, { make: string; model: string; from: number; to: number }>();
  for (const [y, makes] of Object.entries(SPECS)) {
    const year = Number(y);
    for (const [make, models] of Object.entries(makes)) {
      if (family && !family.includes(make)) continue;
      for (const [rawModel, entry] of Object.entries(models)) {
        if (!(entry[slot] ?? []).some((s) => codeOf(kind, s, make, year) === code)) continue;
        const model = cleanSpecModel(make, rawModel);
        if (wrongBrand(make, model)) continue;
        const k = `${make}|${modelSlug(make, model)}`;
        const v = by.get(k);
        if (!v) by.set(k, { make, model, from: year, to: year });
        else {
          v.from = Math.min(v.from, year);
          v.to = Math.max(v.to, year);
        }
      }
    }
  }
  const out = [...by.values()].sort((a, b) => a.make.localeCompare(b.make) || a.model.localeCompare(b.model, "en", { numeric: true }));
  vehicleCache.set(key, out);
  return out;
}
