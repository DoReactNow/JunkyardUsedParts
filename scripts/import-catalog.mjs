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
  title: r.title,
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

const seen = new Set();
let created = 0;
let updated = 0;

async function flush(batch) {
  const found = await db.part.findMany({ where: { sourceId: { in: batch.map((r) => r.sourceId) } }, select: { id: true, sourceId: true } });
  const ids = new Map(found.map((p) => [p.sourceId, p.id]));
  const fresh = batch.filter((r) => !ids.has(r.sourceId));
  if (fresh.length) created += (await db.part.createMany({ data: fresh.map(data), skipDuplicates: true })).count;
  const known = batch.filter((r) => ids.has(r.sourceId));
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
  console.log(`[catalog] ${total} listings: ${created} created, ${updated} updated`);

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
