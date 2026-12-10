import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * Catalog-only Year → Make → Model → Engine/spec finder (home page and collection pages).
 * The last step returns the listings themselves, so "Find my part" goes straight to a product page.
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const partType = sp.get("type") === "Transmission" ? "Transmission" : "Engine";
  const year = parseInt(sp.get("year") || "", 10) || null;
  const make = sp.get("make");
  const model = sp.get("model");
  const base = { status: "available", partType };
  const cache = { headers: { "Cache-Control": "public, max-age=1800, s-maxage=1800" } };

  if (!year) {
    const rows = await db.part.findMany({ where: base, distinct: ["year"], select: { year: true }, orderBy: { year: "desc" } });
    return NextResponse.json(rows.map((r) => String(r.year)), cache);
  }
  if (!make) {
    const rows = await db.part.findMany({ where: { ...base, year }, distinct: ["make"], select: { make: true }, orderBy: { make: "asc" } });
    return NextResponse.json(rows.map((r) => r.make), cache);
  }
  if (!model) {
    const rows = await db.part.findMany({ where: { ...base, year, make }, distinct: ["model"], select: { model: true }, orderBy: { model: "asc" } });
    return NextResponse.json(rows.map((r) => r.model), cache);
  }
  const rows = await db.part.findMany({
    where: { ...base, year, make, model },
    select: { slug: true, spec: true, price: true },
    orderBy: [{ spec: "asc" }],
    take: 200,
  });
  return NextResponse.json(rows.map((r) => ({ spec: r.spec || "All options", slug: r.slug, price: r.price })), cache);
}
