// Loads data/catalog/parts.jsonl and data/catalog/collections.json (from scripts/normalize_catalog.py)
// into the database. Catalog listings (sourceId set) are replaced; listings added by hand in /admin are kept.
//   npx tsx scripts/import-catalog.ts [data/catalog]
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient, type Prisma } from "@prisma/client";

const db = new PrismaClient();
const dir = process.argv[2] || "data/catalog";

type Row = {
  sourceId: string; sourceSkus: string[]; slug: string; stockNo: string; partType: string; year: number; make: string;
  model: string; spec: string; title: string; condition: string; price: number; mileage: number | null; warranty: string;
  photos: string[]; units: Prisma.InputJsonValue; specs: Prisma.InputJsonValue; tags: string[]; status: string;
};
type Col = { slug: string; title: string; kind: string; members: string[] };

const MAKE_FIX: Record<string, string> = { Mercedes: "Mercedes-Benz", Chevy: "Chevrolet", VW: "Volkswagen" };

async function main() {
  const rows: Row[] = readFileSync(join(dir, "parts.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const cols: Col[] = JSON.parse(readFileSync(join(dir, "collections.json"), "utf8"));
  const membership = new Map<string, string[]>();
  for (const c of cols) for (const s of c.members) membership.set(s, [...(membership.get(s) ?? []), c.slug]);

  console.log(`listings: ${rows.length}, collections: ${cols.length}`);
  await db.part.deleteMany({ where: { sourceId: { not: null } } });
  const BATCH = 2000;
  for (let i = 0; i < rows.length; i += BATCH) {
    const data = rows.slice(i, i + BATCH).map((r) => ({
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
    }));
    await db.part.createMany({ data, skipDuplicates: true });
    process.stdout.write(`\r  ${Math.min(i + BATCH, rows.length)} / ${rows.length}`);
  }
  console.log();

  await db.collection.deleteMany({});
  const prices = new Map(rows.map((r) => [r.slug, r.price]));
  await db.collection.createMany({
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
  });
  console.log("done");
}

main().finally(() => db.$disconnect());
