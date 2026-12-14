// Shoppable collections at /collections/[slug]:
//  - make groups defined here (Ford · Lincoln · Mercury engines, GM transmissions, ...)
//  - collections imported with the catalog (engine families, transmission codes, year + make pages)
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { pickPhotos } from "./photos";
import { CATALOG_TTL, cached } from "./memo";
import { catalogPath, resolveMake, resolveModel, type Kind } from "./catalog";

export type Group = { slug: string; title: string; makes: string[]; partType: "Engine" | "Transmission"; badge?: string };

const FORD = ["Ford", "Lincoln", "Mercury"];
const GM = ["Chevrolet", "GMC", "Cadillac", "Buick", "Pontiac", "Oldsmobile", "Saturn", "Hummer"];
const MOPAR = ["Dodge", "Ram", "Jeep", "Chrysler", "Plymouth"];
const ASIAN = ["Toyota", "Honda", "Nissan", "Hyundai", "Kia", "Lexus", "Acura", "Infiniti", "Mazda", "Subaru", "Mitsubishi", "Scion", "Suzuki", "Isuzu", "Genesis"];
const EURO = ["BMW", "Mercedes-Benz", "Audi", "Volkswagen", "Volvo", "Porsche", "Land Rover", "Jaguar", "Mini", "Saab", "Fiat", "Alfa Romeo", "Smart"];

export const GROUPS: Group[] = [
  { slug: "ford-engines", title: "Ford, Lincoln & Mercury Engines", makes: FORD, partType: "Engine", badge: "Top seller" },
  { slug: "gm-engines", title: "Chevy, GMC & GM Engines", makes: GM, partType: "Engine", badge: "VIN-matched" },
  { slug: "dodge-ram-jeep-engines", title: "Dodge, Ram, Jeep & Chrysler Engines", makes: MOPAR, partType: "Engine" },
  { slug: "asian-engines", title: "Toyota, Honda, Nissan & Asian Engines", makes: ASIAN, partType: "Engine" },
  { slug: "european-engines", title: "BMW, Mercedes, Audi & European Engines", makes: EURO, partType: "Engine", badge: "Free shop shipping" },
  { slug: "ford-transmissions", title: "Ford, Lincoln & Mercury Transmissions", makes: FORD, partType: "Transmission", badge: "Top seller" },
  { slug: "gm-transmissions", title: "Chevy, GMC & GM Transmissions", makes: GM, partType: "Transmission" },
  { slug: "dodge-ram-jeep-transmissions", title: "Dodge, Ram, Jeep & Chrysler Transmissions", makes: MOPAR, partType: "Transmission" },
  { slug: "asian-transmissions", title: "Toyota, Honda, Nissan & Asian Transmissions", makes: ASIAN, partType: "Transmission" },
  { slug: "european-transmissions", title: "BMW, Mercedes, Audi & European Transmissions", makes: EURO, partType: "Transmission" },
];

export const groupImage = (g: Group) => pickPhotos({ make: g.makes[0], partType: g.partType }).files[0] ?? "/img/engine.svg";

export type GroupStat = Group & { count: number; from: number | null; image: string };

/** In-stock count and lowest price for each group (one grouped query). */
export function groupStats(): Promise<GroupStat[]> {
  return cached("group-stats", CATALOG_TTL, computeGroupStats);
}
async function computeGroupStats(): Promise<GroupStat[]> {
  const [rows, priced] = await Promise.all([
    db.part.groupBy({ by: ["make", "partType"], where: { status: "available" }, _count: true }),
    db.part.groupBy({ by: ["make", "partType"], where: { status: "available", price: { gt: 0 } }, _min: { price: true } }),
  ]);
  return GROUPS.map((g) => {
    const hit = rows.filter((r) => r.partType === g.partType && g.makes.includes(r.make));
    const prices = priced
      .filter((r) => r.partType === g.partType && g.makes.includes(r.make))
      .map((r) => r._min.price ?? 0)
      .filter((p) => p > 0);
    return { ...g, count: hit.reduce((n, r) => n + r._count, 0), from: prices.length ? Math.min(...prices) : null, image: groupImage(g) };
  });
}

export type CollectionView = {
  slug: string;
  title: string;
  intro: string;
  partType: "Engine" | "Transmission" | null;
  where: Prisma.PartWhereInput;
  image: string;
};

const cleanTitle = (t: string) => t.replace(/\s+for sale$/i, "").replace(/^used\s+/i, "Used ");

/** "Used Ford, Lincoln & Mercury Engines" → "Ford, Lincoln & Mercury engines" (brand names keep their capitals). */
export const collectionNoun = (title: string) =>
  title.replace(/^Used\s+/i, "").replace(/\s+for sale$/i, "").replace(/\b(Engines|Transmissions|Parts)\b/g, (w) => w.toLowerCase());

function introFor(title: string, partType: string | null) {
  const what = partType ? partType.toLowerCase() : "part";
  return `Each of the ${collectionNoun(title)} below is listed with its donor mileage and price, or marked “Call for price”. Units are tested and inspected, matched to your VIN before they ship, covered by a 3-month warranty and shipped free to your repair shop. Not sure which one fits? Text us your VIN and we'll confirm the exact ${what} for you.`;
}

export async function getCollection(slug: string): Promise<CollectionView | null> {
  const g = GROUPS.find((x) => x.slug === slug);
  if (g) {
    return {
      slug,
      title: `Used ${g.title}`,
      intro: introFor(g.title, g.partType),
      partType: g.partType,
      where: { status: "available", partType: g.partType, make: { in: g.makes } },
      image: groupImage(g),
    };
  }
  const c = await db.collection.findUnique({ where: { slug } });
  if (!c) return null;
  const partType = c.partType === "Engine" || c.partType === "Transmission" ? c.partType : null;
  const first = await db.part.findFirst({ where: { collections: { has: slug } }, select: { make: true, partType: true } });
  return {
    slug,
    title: cleanTitle(c.title),
    intro: c.intro || introFor(cleanTitle(c.title), partType),
    partType,
    where: { status: "available", collections: { has: slug } },
    image: (first && pickPhotos(first).files[0]) || "/img/engine.svg",
  };
}

/**
 * Imported collections that duplicate a catalog page ("Used Ford Engines For Sale" = /used-engines/ford,
 * "Used Honda Civic Engines" = /used-engines/honda/civic, "Used Engines For Sale" = /used-engines) compete with it
 * in search. Those collections redirect (301) to the catalog page; the others (year + make, engine families,
 * transmission codes, regions) are their own pages. Slug → target path.
 */
const MAKE_ALIAS: Record<string, string> = { chevy: "chevrolet", vw: "volkswagen", mercedes: "mercedes-benz", infinity: "infiniti" };
const FIXED_TARGETS: Record<string, string> = {
  "used-engines-for-sale": "/used-engines",
  "used-transmissions-for-sale": "/used-transmissions",
  "used-european-engines-for-sale": "/collections/european-engines",
  "used-asian-engines-for-sale": "/collections/asian-engines",
};

export function collectionRedirects(): Promise<Map<string, string>> {
  return cached("collection-redirects", CATALOG_TTL, async () => {
    const rows = await db.collection.findMany({ select: { slug: true } });
    const out = new Map<string, string>();
    for (const { slug } of rows) {
      const target = FIXED_TARGETS[slug] ?? (await catalogTarget(slug));
      if (target) out.set(slug, target);
    }
    return out;
  });
}

async function catalogTarget(slug: string): Promise<string | null> {
  const m = /^used-(.+)-(engines|transmissions)-for-sale$/.exec(slug);
  if (!m) return null;
  const kind = `used-${m[2]}` as Kind;
  const words = m[1].split("-");
  // Longest make first, so "land-rover-..." isn't read as make "land".
  for (let i = words.length; i >= 1; i--) {
    const makeWords = words.slice(0, i).join("-");
    const make = await resolveMake(kind, MAKE_ALIAS[makeWords] ?? makeWords);
    if (!make) continue;
    if (i === words.length) return catalogPath(kind, make.name);
    const model = await resolveModel(kind, make.name, words.slice(i).join("-"));
    return model ? catalogPath(kind, make.name, model.name) : null;
  }
  return null;
}

/** Where a link to a collection should point: the catalog page it redirects to, or the collection itself. */
export async function collectionHref(slug: string) {
  return (await collectionRedirects()).get(slug) ?? `/collections/${slug}`;
}

/** Featured imported collections for the directory page and footers, largest first. */
export function topCollections(kind?: "engine" | "transmission", take = 24) {
  return cached(`top-collections:${kind ?? "all"}:${take}`, CATALOG_TTL, () =>
    db.collection.findMany({ where: { count: { gte: 3 }, ...(kind ? { kind } : {}) }, orderBy: [{ count: "desc" }], take }),
  );
}

/** Year and make filters, unit count and lowest price for one collection page. */
export function collectionFacets(c: CollectionView) {
  return cached(`collection-facets:${c.slug}`, CATALOG_TTL, async () => {
    const [years, makes, agg, priced] = await Promise.all([
      db.part.groupBy({ by: ["year"], where: c.where, _count: true, orderBy: { year: "desc" } }),
      db.part.groupBy({ by: ["make"], where: c.where, _count: true, orderBy: { make: "asc" } }),
      db.part.count({ where: c.where }),
      db.part.aggregate({ where: { ...c.where, price: { gt: 0 } }, _min: { price: true } }),
    ]);
    return { years, makes, count: agg, minPrice: priced._min.price };
  });
}

/** Home page summary: stock per part type and a strip of recently listed units, one per make. */
export function homeSummary() {
  return cached("home-summary", CATALOG_TTL, async () => {
    const [counts, recent] = await Promise.all([
      db.part.groupBy({ by: ["partType"], where: { status: "available" }, _count: true }),
      db.part.findMany({
        where: { status: "available", year: { gte: 2010 }, price: { gte: 900, lte: 4500 } },
        orderBy: { updatedAt: "desc" },
        take: 400,
      }),
    ]);
    const seen = new Set<string>();
    const latest = recent.filter((p) => !seen.has(p.make) && seen.add(p.make)).slice(0, 12);
    return { counts: counts.map((c) => ({ partType: c.partType, count: c._count })), latest };
  });
}
