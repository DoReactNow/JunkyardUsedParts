// Search-friendly catalog pages: /used-engines/[make]/[model]/[year] and the same for transmissions.
// Every page is built from the live listings, so new uploads (sales sheet or vendor lists) add pages automatically.
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { listPricedFirst, slugify } from "./inventory";
import { modelSlug, normalizeModel } from "./models";
import { CATALOG_TTL, cached } from "./memo";

export const KINDS = {
  "used-engines": { partType: "Engine", plural: "Engines", singular: "engine" },
  "used-transmissions": { partType: "Transmission", plural: "Transmissions", singular: "transmission" },
} as const;
export type Kind = keyof typeof KINDS;

/**
 * Page title that fits in search results (~65 characters with the " | Junkyard Used Parts" suffix the layout adds):
 * drops "for Sale" first, then the brand suffix. `head` is e.g. "Used 2004 Dodge Dakota Engines".
 */
export function fitTitle(head: string, from: string, brand: string): string | { absolute: string } {
  const MAX = 65;
  const suffix = ` | ${brand}`;
  const full = `${head} for Sale${from}`;
  if (full.length + suffix.length <= MAX) return full;
  const short = `${head}${from}`;
  if (short.length + suffix.length <= MAX) return short;
  return { absolute: short };
}

export const catalogPath = (kind: Kind, make?: string, model?: string, year?: number) =>
  "/" + [kind, make && slugify(make), make && model && modelSlug(make, model), year && String(year)].filter(Boolean).join("/");

/**
 * One catalog page. `names` are the spellings stored on listings that the page covers (query with them);
 * `aliases` are the URL slugs those spellings used to have, which now redirect to `slug`.
 */
export type Facet = { name: string; slug: string; count: number; from: number; names: string[]; aliases: string[] };

/**
 * The supplier lists some front- or rear-wheel-drive units under all-wheel-drive model names too ("A6 Quattro" with
 * "AT, FWD"; "328i xDrive" with "RWD"); the same unit is also listed under the plain model. Those rows are left off
 * catalog pages and out of search (see parts/[slug]), so an AWD page only shows AWD units.
 */
const AWD_MODEL_WORDS = ["quattro", "xdrive", "4matic", "4motion"];
const TWO_WD_SPEC_WORDS = ["FWD", "RWD", "2WD", "4x2"];
export const drivetrainMismatch = (p: { model: string; spec: string }) =>
  AWD_MODEL_WORDS.some((w) => p.model.toLowerCase().includes(w)) && TWO_WD_SPEC_WORDS.some((w) => new RegExp(`\\b${w}\\b`, "i").test(p.spec));
export const notDrivetrainMismatch = {
  NOT: {
    AND: [
      { OR: AWD_MODEL_WORDS.map((w) => ({ model: { contains: w, mode: "insensitive" as const } })) },
      { OR: TWO_WD_SPEC_WORDS.map((w) => ({ spec: { contains: w, mode: "insensitive" as const } })) },
    ],
  },
};

const avail = (kind: Kind) => ({ status: "available", partType: KINDS[kind].partType, ...notDrivetrainMismatch });

/**
 * Lowest real price, ignoring 0. Listings without a price are stored as 0 ("call for price") and must never
 * show up as "from $0". Returns 0 when nothing is priced.
 */
export const lowestPrice = (...prices: (number | null | undefined)[]) =>
  prices.reduce<number>((lo, p) => (p && p > 0 && (!lo || p < lo) ? p : lo), 0);

/** " from $1,250", or "" when nothing on the page has a price. */
export const fromText = (price: number) => (price > 0 ? ` from $${price.toLocaleString("en-US")}` : "");
const ci = (value: string) => ({ equals: value, mode: "insensitive" as const });

/**
 * Groups rows by URL slug, so spellings of one name share one page. The page is named after the
 * spelling with the most listings.
 */
function mergeBySlug(
  rows: { name: string; count: number; from: number }[],
  slugOf: (name: string) => string = slugify,
  display: (name: string) => string = (n) => n,
): Facet[] {
  const bySlug = new Map<string, Facet & { best: number }>();
  for (const r of rows) {
    const slug = slugOf(r.name);
    const f = bySlug.get(slug) ?? bySlug.set(slug, { name: display(r.name), slug, count: 0, from: r.from, names: [], aliases: [], best: -1 }).get(slug)!;
    if (r.count > f.best) { f.name = display(r.name); f.best = r.count; }
    f.count += r.count;
    f.from = lowestPrice(f.from, r.from);
    f.names.push(r.name);
    const old = slugify(r.name);
    if (old !== slug && !f.aliases.includes(old)) f.aliases.push(old);
  }
  return [...bySlug.values()].map(({ name, slug, count, from, names, aliases }) => ({ name, slug, count, from, names, aliases }));
}

export function makesFor(kind: Kind): Promise<Facet[]> {
  return cached(`makes:${kind}`, CATALOG_TTL, () => computeMakes(kind));
}
async function computeMakes(kind: Kind): Promise<Facet[]> {
  const [rows, priced] = await Promise.all([
    db.part.groupBy({ by: ["make"], where: avail(kind), _count: true }),
    db.part.groupBy({ by: ["make"], where: { ...avail(kind), price: { gt: 0 } }, _min: { price: true } }),
  ]);
  const lo = new Map(priced.map((r) => [r.make, r._min.price ?? 0]));
  return mergeBySlug(rows.map((r) => ({ name: r.make, count: r._count, from: lo.get(r.make) ?? 0 })))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function modelsFor(kind: Kind, make: string): Promise<Facet[]> {
  return cached(`models:${kind}:${make.toLowerCase()}`, CATALOG_TTL, () => computeModels(kind, make));
}
async function computeModels(kind: Kind, make: string): Promise<Facet[]> {
  const where = { ...avail(kind), make: ci(make) };
  const [rows, priced] = await Promise.all([
    db.part.groupBy({ by: ["model"], where, _count: true }),
    db.part.groupBy({ by: ["model"], where: { ...where, price: { gt: 0 } }, _min: { price: true } }),
  ]);
  const lo = new Map(priced.map((r) => [r.model, r._min.price ?? 0]));
  return mergeBySlug(
    rows.map((r) => ({ name: r.model, count: r._count, from: lo.get(r.model) ?? 0 })),
    (m) => modelSlug(make, m),
    (m) => normalizeModel(make, m),
  ).sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
}

/** `models` are the spellings a model page covers (Facet.names). */
const modelWhere = (models: string[]) => ({ model: { in: models } });

export async function yearsFor(kind: Kind, make: string, models: string[]): Promise<Facet[]> {
  const where = { ...avail(kind), make: ci(make), ...modelWhere(models) };
  const [rows, priced] = await Promise.all([
    db.part.groupBy({ by: ["year"], where, _count: true }),
    db.part.groupBy({ by: ["year"], where: { ...where, price: { gt: 0 } }, _min: { price: true } }),
  ]);
  const lo = new Map(priced.map((r) => [r.year, r._min.price ?? 0]));
  return rows
    .map((r) => ({ name: String(r.year), slug: String(r.year), count: r._count, from: lo.get(r.year) ?? 0, names: [String(r.year)], aliases: [] }))
    .sort((a, b) => Number(b.name) - Number(a.name));
}

/** What a model or model-year page actually lists: the facts its "at a glance" summary is written from. */
export type PageStats = {
  count: number;
  years: [number, number] | null;
  priced: number;
  price: [number, number] | null;
  miles: [number, number] | null;
  specs: { spec: string; count: number }[];
};

export function pageStats(kind: Kind, make: string, models: string[], year?: number): Promise<PageStats> {
  const where = { ...avail(kind), make: ci(make), ...modelWhere(models), ...(year ? { year } : {}) };
  return statsFor(`page-stats:${kind}:${make.toLowerCase()}:${models.join("|")}:${year ?? ""}`, where);
}

/** The same summary for any set of listings (collections use it); `key` names it in the cache. */
export function statsFor(key: string, where: Prisma.PartWhereInput): Promise<PageStats> {
  return cached(key, CATALOG_TTL, async () => {
    const [all, priced, specs] = await Promise.all([
      db.part.aggregate({ where, _count: true, _min: { year: true, mileage: true }, _max: { year: true, mileage: true } }),
      db.part.aggregate({ where: { ...where, price: { gt: 0 } }, _count: true, _min: { price: true }, _max: { price: true } }),
      db.part.groupBy({ by: ["spec"], where: { ...where, spec: { not: "" } }, _count: { spec: true }, orderBy: { _count: { spec: "desc" } }, take: 5 }),
    ]);
    const pair = (a: number | null, b: number | null): [number, number] | null => (a != null && b != null ? [a, b] : null);
    return {
      count: all._count,
      years: pair(all._min.year, all._max.year),
      priced: priced._count,
      price: pair(priced._min.price, priced._max.price),
      miles: all._min.mileage ? pair(all._min.mileage, all._max.mileage) : null,
      specs: specs.map((s) => ({ spec: s.spec, count: s._count.spec })),
    };
  });
}

/** Slug in the URL → the make/model stored on listings (null = no page). Old model slugs match by alias. */
export async function resolveMake(kind: Kind, slug: string) {
  return (await makesFor(kind)).find((m) => m.slug === slug) ?? null;
}
export async function resolveModel(kind: Kind, make: string, slug: string) {
  const models = await modelsFor(kind, make);
  return models.find((m) => m.slug === slug) ?? models.find((m) => m.aliases.includes(slug)) ?? null;
}

export function listingsFor(kind: Kind, f: { make?: string; models?: string[]; year?: number }, take = 24) {
  return listPricedFirst({
    where: { ...avail(kind), ...(f.make ? { make: ci(f.make) } : {}), ...(f.models ? modelWhere(f.models) : {}), ...(f.year ? { year: f.year } : {}) },
    orderBy: [{ year: "desc" }, { price: "asc" }],
    take,
  });
}

/**
 * Listings for a hub or make page: one unit from each of the most-stocked makes or models, so the page opens with
 * what people usually need (Camry, Corolla, Tacoma) instead of the newest model year (2024 hybrids and EV motors).
 * Within a model it picks a priced unit from its best-stocked year, falling back to an unpriced one.
 */
export function popularListings(kind: Kind, groups: Facet[], make?: string, take = 24) {
  const top = [...groups].sort((a, b) => b.count - a.count).slice(0, take);
  return cached(`popular:${kind}:${make?.toLowerCase() ?? ""}:${top.map((g) => g.slug).join(",")}`, CATALOG_TTL, async () => {
    const picks = await Promise.all(
      top.map(async (g) => {
        let where: Prisma.PartWhereInput = { ...avail(kind), ...(make ? { make: ci(make), model: { in: g.names } } : { make: { in: g.names } }) };
        // On the hub each make shows its best-stocked model (Camry, F-150), not whichever model is cheapest.
        if (!make) {
          const [topModel] = await db.part.groupBy({ by: ["model"], where, _count: { model: true }, orderBy: { _count: { model: "desc" } }, take: 1 });
          if (topModel) where = { ...where, model: topModel.model };
        }
        // The model's best-stocked year (usually a mainstream one), not its newest: the newest is often a hybrid or EV unit.
        const [busiest] = await db.part.groupBy({ by: ["year"], where, _count: { year: true }, orderBy: [{ _count: { year: "desc" } }, { year: "desc" }], take: 1 });
        const inYear: Prisma.PartWhereInput = busiest ? { ...where, year: busiest.year } : where;
        const conventional: Prisma.PartWhereInput = { NOT: [{ spec: { contains: "electric", mode: "insensitive" } }, { spec: { contains: "hybrid", mode: "insensitive" } }] };
        return (
          (await db.part.findFirst({ where: { AND: [inYear, conventional], price: { gt: 0 } }, orderBy: [{ price: "asc" }] })) ??
          (await db.part.findFirst({ where: { ...inYear, price: { gt: 0 } }, orderBy: [{ price: "asc" }] })) ??
          (await db.part.findFirst({ where: inYear }))
        );
      }),
    );
    return picks.filter((p): p is NonNullable<typeof p> => Boolean(p));
  });
}

/**
 * Minimum listings for a catalog page to be indexed. Year and model pages with only a few units are
 * near-copies of each other and of the product page, so they stay live for shoppers but are noindex,follow
 * and left out of the sitemap. Hubs and make pages are always indexed.
 */
export const MIN_INDEXABLE = { model: 3, year: 5 } as const;

export function isIndexable(level: "hub" | "make" | "model" | "year", count: number) {
  return level === "hub" || level === "make" || count >= MIN_INDEXABLE[level];
}

/** Every indexable catalog URL, for the sitemap, with the newest listing change on that page. */
export function allCatalogPaths() {
  return cached("catalog-paths", CATALOG_TTL, computeCatalogPaths);
}
async function computeCatalogPaths() {
  const out: { path: string; lastModified?: Date }[] = [];
  for (const kind of Object.keys(KINDS) as Kind[]) {
    const rows = await db.part.groupBy({ by: ["make", "model", "year"], where: avail(kind), _count: true, _max: { updatedAt: true } });
    // Counts per URL, so spellings that share a page add up on it.
    type Acc = { n: number; at?: Date };
    const add = (map: Map<string, Acc>, path: string, n: number, at: Date | null) => {
      const a = map.get(path) ?? map.set(path, { n: 0 }).get(path)!;
      a.n += n;
      if (at && (!a.at || at > a.at)) a.at = at;
    };
    const hub = new Map<string, Acc>();
    const makes = new Map<string, Acc>();
    const models = new Map<string, Acc>();
    const years = new Map<string, Acc>();
    for (const r of rows) {
      const at = r._max.updatedAt;
      add(hub, catalogPath(kind), r._count, at);
      add(makes, catalogPath(kind, r.make), r._count, at);
      add(models, catalogPath(kind, r.make, r.model), r._count, at);
      add(years, catalogPath(kind, r.make, r.model, r.year), r._count, at);
    }
    for (const [path, a] of hub) out.push({ path, lastModified: a.at });
    if (!hub.size) out.push({ path: catalogPath(kind) });
    for (const [path, a] of makes) out.push({ path, lastModified: a.at });
    for (const [path, a] of models) if (isIndexable("model", a.n)) out.push({ path, lastModified: a.at });
    for (const [path, a] of years) if (isIndexable("year", a.n)) out.push({ path, lastModified: a.at });
  }
  return out;
}
