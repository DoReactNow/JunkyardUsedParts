import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/business";
import { KINDS, allCatalogPaths, type Kind } from "@/lib/catalog";
import { codePath, codesFor } from "@/lib/codes";
import { GROUPS } from "@/lib/collections";
import { GUIDES } from "@/lib/guides";

export const dynamic = "force-dynamic";

// Search engines accept at most 50,000 URLs per sitemap file. Sitemap 0 holds the site pages, catalog,
// code and collection pages; sitemaps 1..n hold product pages in chunks.
const CHUNK = 40_000;

// The sitemap routes are fixed when the app is built (there's no database then), so enough slots are
// reserved for up to MAX_FILES * CHUNK products; unused ones are empty. robots.txt lists only the ones in use.
const MAX_FILES = 6;

export async function generateSitemaps() {
  return Array.from({ length: MAX_FILES + 1 }, (_, id) => ({ id }));
}

/** Sitemap ids that actually hold URLs right now (for robots.txt). */
export async function sitemapsInUse() {
  const n = await db.part.count({ where: { status: "available" } });
  return Array.from({ length: Math.min(MAX_FILES, Math.ceil(n / CHUNK)) + 1 }, (_, id) => ({ id }));
}

export default async function sitemap({ id }: { id: Promise<string> | string }): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const n = Number(await id);
  if (n > 0) {
    const parts = await db.part.findMany({
      where: { status: "available" },
      select: { slug: true, updatedAt: true },
      orderBy: { id: "asc" },
      skip: (n - 1) * CHUNK,
      take: CHUNK,
    });
    return parts.map((p) => ({ url: `${base}/parts/${p.slug}`, lastModified: p.updatedAt }));
  }

  const pages = [
    "", "/about", "/our-process", "/get-a-quote", "/price-guide", "/collections", "/guides", ...GUIDES.map((g) => `/guides/${g.slug}`),
    "/warranty", "/warranty-claim", "/shipping-returns", "/faq", "/repair-shops", "/contact", "/privacy", "/terms",
  ];
  const catalog = await allCatalogPaths();
  const codes: { path: string; lastModified?: Date }[] = [];
  for (const kind of Object.keys(KINDS) as Kind[]) {
    const list = await codesFor(kind);
    if (!list.length) continue;
    const newest = list.reduce((d, c) => (c.updated > d ? c.updated : d), list[0].updated);
    codes.push({ path: `/${kind}/code`, lastModified: newest }, ...list.map((c) => ({ path: codePath(kind, c.code), lastModified: c.updated })));
  }
  const collections = await db.collection.findMany({ where: { count: { gte: 3 } }, select: { slug: true, updatedAt: true } });
  return [
    ...pages.map((p) => ({ url: `${base}${p}` })),
    ...GROUPS.map((g) => ({ url: `${base}/collections/${g.slug}` })),
    ...collections.map((c) => ({ url: `${base}/collections/${c.slug}`, lastModified: c.updatedAt })),
    ...[...catalog, ...codes].map((p) => ({ url: `${base}${p.path}`, ...(p.lastModified ? { lastModified: p.lastModified } : {}) })),
  ];
}
