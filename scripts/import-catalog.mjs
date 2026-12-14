// Loads the catalog (data/catalog/parts.jsonl.gz + collections.json.gz, made by scripts/normalize_catalog.py)
// into the database. Plain Node so it also runs inside the production container:
//   node scripts/import-catalog.mjs [data/catalog]
//
// Listings are matched on sourceId, so their ids and URLs stay stable between imports:
//   new → created · existing → updated · no longer in the catalog → marked "sold" (page stays up, buy is off)
// Listings added by hand in /admin (no sourceId) are never touched. Collections are replaced.
//
// The parts file is streamed and handled in small batches so the import fits in a little memory on the VPS.
import { createReadStream, readFileSync, existsSync } from "node:fs";
import { createGunzip, gunzipSync } from "node:zlib";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const dir = process.argv[2] || "data/catalog";
const MAKE_FIX = { Mercedes: "Mercedes-Benz", Chevy: "Chevrolet", VW: "Volkswagen" };
const BATCH = 500;

function readJson(name) {
  const gz = join(dir, `${name}.gz`);
  return JSON.parse(existsSync(gz) ? gunzipSync(readFileSync(gz)).toString("utf8") : readFileSync(join(dir, name), "utf8"));
}

function lines(name) {
  const gz = join(dir, `${name}.gz`);
  const input = existsSync(gz) ? createReadStream(gz).pipe(createGunzip()) : createReadStream(join(dir, name));
  return createInterface({ input, crlfDelay: Infinity });
}

// Collection membership: slug of a listing → collection slugs. Collections are written at the end.
const cols = readJson("collections.json");
const membership = new Map();
const colStats = cols.map((c) => ({ slug: c.slug, title: c.title, kind: c.kind, count: c.members.length, min: null }));
cols.forEach((c, i) => {
  for (const s of c.members) {
    const list = membership.get(s);
    if (list) list.push(i);
    else membership.set(s, [i]);
  }
});
cols.length = 0; // member lists no longer needed

// "2024 Ram Ram 1500 Used Transmission" → "2024 Ram 1500 …"; "Accord used Used Engine" → "Accord Used Engine".
// Only the title changes: slug, stock number and the stored model stay as they are, so URLs never move.
const cleanTitle = (title, make) => {
  const m = make.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return title.replace(new RegExp(`^(\\d{4}) (${m}) ${m} `, "i"), "$1 $2 ").replace(/ (?:used|reman) (Used|Remanufactured) /i, " $1 ");
};

// Key order differs between the catalog file and what Postgres returns, so compare with sorted keys.
const stable = (v) =>
  Array.isArray(v) ? `[${v.map(stable).join()}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${k}:${stable(v[k])}`).join()}}` : JSON.stringify(v ?? null);

const data = (r) => ({
  sourceId: r.sourceId,
  sourceSkus: r.sourceSkus,
  slug: r.slug,
  stockNo: r.stockNo,
  partType: r.partType,
  year: r.year,
  make: MAKE_FIX[r.make] ?? r.make,
  model: r.model,
  spec: r.spec,
  title: cleanTitle(r.title, r.make),
  condition: r.condition,
  price: r.price,
  mileage: r.mileage,
  warranty: r.warranty,
  photos: r.photos,
  units: r.units,
  specs: r.specs,
  tags: r.tags,
  collections: (membership.get(r.slug) ?? []).map((i) => colStats[i].slug),
  status: r.status,
});

const FIELDS = ["sourceId", "sourceSkus", "slug", "stockNo", "partType", "year", "make", "model", "spec", "title", "condition", "price", "mileage", "warranty", "photos", "units", "specs", "tags", "collections", "status"];

const seen = new Set();
let created = 0;
let updated = 0;
let unchanged = 0;

/**
 * A stock number is 6 hex characters, so among 80,000 listings a few hundred come out the same. The second listing
 * gets the next free number made from its own id; before this it was silently skipped as a duplicate.
 */
async function giveOwnStockNo(rows) {
  const alt = (r, n) => `JU-${createHash("sha256").update(`${r.sourceId}|${n}`).digest("hex").slice(0, 6).toUpperCase()}`;
  const options = new Map(rows.map((r) => [r, [r.stockNo, ...Array.from({ length: 8 }, (_, n) => alt(r, n + 1))]]));
  const used = new Set((await db.part.findMany({ where: { stockNo: { in: [...options.values()].flat() } }, select: { stockNo: true } })).map((p) => p.stockNo));
  for (const [r, list] of options) {
    const free = list.find((no) => !used.has(no));
    if (!free) throw new Error(`no free stock number for ${r.slug}`);
    used.add(free);
    r.stockNo = free;
  }
}

async function flush(batch) {
  const found = await db.part.findMany({ where: { sourceId: { in: batch.map((r) => r.sourceId) } }, select: { id: true, ...Object.fromEntries(FIELDS.map((f) => [f, true])) } });
  const ids = new Map(found.map((p) => [p.sourceId, p.id]));
  const fresh = batch.filter((r) => !ids.has(r.sourceId));
  if (fresh.length) await giveOwnStockNo(fresh);
  if (fresh.length) created += (await db.part.createMany({ data: fresh.map(data), skipDuplicates: true })).count;
  // Only listings that really changed are written: each write moves updatedAt, which is the sitemap's "last modified".
  const now = new Map(found.map((p) => [p.sourceId, p]));
  const known = batch.filter((r) => {
    const old = now.get(r.sourceId);
    if (!old) return false;
    r.stockNo = old.stockNo; // a number customers may already have never changes
    const next = data(r);
    const same = FIELDS.every((f) => next[f] === undefined || stable(next[f]) === stable(old[f]));
    if (same) unchanged++;
    return !same;
  });
  if (known.length) {
    await db.$transaction(known.map((r) => db.part.update({ where: { id: ids.get(r.sourceId) }, data: data(r) })));
    updated += known.length;
  }
}

async function main() {
  console.log(`[catalog] importing from ${dir} (${colStats.length} collections)`);
  let batch = [];
  let total = 0;
  for await (const line of lines("parts.jsonl")) {
    if (!line.trim()) continue;
    const r = JSON.parse(line);
    seen.add(r.sourceId);
    if (r.price > 0) for (const i of membership.get(r.slug) ?? []) colStats[i].min = Math.min(colStats[i].min ?? Infinity, r.price);
    batch.push(r);
    total++;
    if (batch.length >= BATCH) {
      await flush(batch);
      batch = [];
      if (total % 10000 === 0) console.log(`[catalog] ${total} processed`);
    }
  }
  if (batch.length) await flush(batch);
  console.log(`[catalog] ${total} listings: ${created} created, ${updated} updated, ${unchanged} unchanged`);

  // Listings that dropped out of the catalog: mark sold, in pages of ids
  let gone = 0;
  let cursor;
  for (;;) {
    const page = await db.part.findMany({
      where: { sourceId: { not: null }, status: { not: "sold" } },
      select: { id: true, sourceId: true },
      orderBy: { id: "asc" },
      take: 5000,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });
    if (!page.length) break;
    cursor = page[page.length - 1].id;
    const drop = page.filter((p) => !seen.has(p.sourceId)).map((p) => p.id);
    if (drop.length) gone += (await db.part.updateMany({ where: { id: { in: drop } }, data: { status: "sold" } })).count;
  }
  console.log(`[catalog] marked ${gone} sold (no longer in the catalog)`);

  // Collections are replaced, but one that didn't change keeps its date.
  const old = new Map((await db.collection.findMany()).map((c) => [c.slug, c]));
  const dateOf = (c) => {
    const o = old.get(c.slug);
    return o && o.title === c.title && o.count === c.count && o.minPrice === (c.min ?? null) ? o.updatedAt : new Date();
  };
  await db.$transaction([
    db.collection.deleteMany({}),
    db.collection.createMany({
      data: colStats.map((c) => ({
        slug: c.slug,
        title: c.title,
        kind: c.kind,
        partType: c.kind === "engine" ? "Engine" : c.kind === "transmission" ? "Transmission" : null,
        count: c.count,
        minPrice: c.min ?? null,
        updatedAt: dateOf(c),
      })),
    }),
  ]);
  console.log(`[catalog] collections replaced (${colStats.length}). Done.`);
}

main()
  .catch((e) => {
    console.error("[catalog] import failed:", e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
