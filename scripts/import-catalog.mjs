// Loads the catalog (data/catalog/parts.jsonl.gz + collections.json.gz, made by scripts/normalize_catalog.py)
// into the database. Plain Node so it also runs inside the production container:
//   node scripts/import-catalog.mjs [data/catalog]
//
// Listings are matched on sourceId, so their ids and URLs stay stable between imports:
//   new → created · existing → updated · no longer in the catalog → marked "sold" (page stays up, buy is off)
// Listings added by hand in /admin (no sourceId) are never touched. Collections are replaced.
import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const dir = process.argv[2] || "data/catalog";
const MAKE_FIX = { Mercedes: "Mercedes-Benz", Chevy: "Chevrolet", VW: "Volkswagen" };

function readText(name) {
  const gz = join(dir, `${name}.gz`);
  if (existsSync(gz)) return gunzipSync(readFileSync(gz)).toString("utf8");
  return readFileSync(join(dir, name), "utf8");
}

const rows = readText("parts.jsonl").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const cols = JSON.parse(readText("collections.json"));
const membership = new Map();
for (const c of cols) for (const s of c.members) membership.set(s, [...(membership.get(s) ?? []), c.slug]);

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
  collections: membership.get(r.slug) ?? [],
  status: r.status,
});

async function main() {
  console.log(`[catalog] ${rows.length} listings, ${cols.length} collections in ${dir}`);
  const existing = new Map(
    (await db.part.findMany({ where: { sourceId: { not: null } }, select: { id: true, sourceId: true } })).map((p) => [p.sourceId, p.id]),
  );
  const fresh = rows.filter((r) => !existing.has(r.sourceId));
  const known = rows.filter((r) => existing.has(r.sourceId));

  for (let i = 0; i < fresh.length; i += 2000) {
    await db.part.createMany({ data: fresh.slice(i, i + 2000).map(data), skipDuplicates: true });
  }
  console.log(`[catalog] created ${fresh.length}`);

  for (let i = 0; i < known.length; i += 250) {
    await db.$transaction(known.slice(i, i + 250).map((r) => db.part.update({ where: { id: existing.get(r.sourceId) }, data: data(r) })));
    if (i % 10000 === 0) process.stdout.write(`\r[catalog] updated ${i} / ${known.length}`);
  }
  console.log(`\r[catalog] updated ${known.length}            `);

  const keep = new Set(rows.map((r) => r.sourceId));
  const gone = [...existing.keys()].filter((id) => !keep.has(id));
  for (let i = 0; i < gone.length; i += 5000) {
    await db.part.updateMany({ where: { sourceId: { in: gone.slice(i, i + 5000) } }, data: { status: "sold" } });
  }
  console.log(`[catalog] marked ${gone.length} sold (no longer in the catalog)`);

  const prices = new Map(rows.map((r) => [r.slug, r.price]));
  await db.$transaction([
    db.collection.deleteMany({}),
    db.collection.createMany({
      data: cols.map((c) => {
        const ps = c.members.map((m) => prices.get(m) ?? 0).filter((p) => p > 0);
        return {
          slug: c.slug,
          title: c.title,
          kind: c.kind,
          partType: c.kind === "engine" ? "Engine" : c.kind === "transmission" ? "Transmission" : null,
          count: c.members.length,
          minPrice: ps.length ? Math.min(...ps) : null,
        };
      }),
    }),
  ]);
  console.log(`[catalog] collections replaced (${cols.length}). Done.`);
}

main()
  .catch((e) => {
    console.error("[catalog] import failed:", e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
