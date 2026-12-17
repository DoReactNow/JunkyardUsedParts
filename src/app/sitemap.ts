import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/business";
import { KINDS, allCatalogPaths, notDrivetrainMismatch, type Kind } from "@/lib/catalog";
import { codePath, codesFor } from "@/lib/codes";
import { GROUPS, collectionRedirects } from "@/lib/collections";
import { GUIDES } from "@/lib/guides";

export const dynamic = "force-dynamic";

// Search engines accept at most 50,000 URLs per sitemap file. Files are split by page type so Search Console
// shows indexing per type: 0 = site pages, collections, make hubs and engine-code pages; 1 = model and model-year
// pages; 2..n = product pages in chunks. Units without a price are noindex (see parts/[slug]) and left out.
const CHUNK = 40_000;
const FIRST_PRODUCT_FILE = 2;
const listedPart = { status: "available", price: { gt: 0 }, ...notDrivetrainMismatch };

// The sitemap routes are fixed when the app is built (there's no database then), so enough slots are
// reserved for up to MAX_FILES * CHUNK products; unused ones are empty. robots.txt lists only the ones in use.
const MAX_FILES = 6;

export async function generateSitemaps() {
  return Array.from({ length: FIRST_PRODUCT_FILE + MAX_FILES }, (_, id) => ({ id }));
}

/** Sitemap ids that actually hold URLs right now (for robots.txt). */
export async function sitemapsInUse() {
  const n = await db.part.count({ where: listedPart });
  return Array.from({ length: FIRST_PRODUCT_FILE + Math.min(MAX_FILES, Math.ceil(n / CHUNK)) }, (_, id) => ({ id }));
}

/** Newest lastModified in one sitemap file, for its <lastmod> in the sitemap index. Product files read only the dates. */
export async function sitemapLastModified(n: number): Promise<Date | undefined> {
  const dates =
    n >= FIRST_PRODUCT_FILE
      ? (await db.part.findMany({
          where: listedPart,
          select: { updatedAt: true },
          orderBy: { id: "asc" },
          skip: (n - FIRST_PRODUCT_FILE) * CHUNK,
          take: CHUNK,
        })).map((p) => p.updatedAt)
      : (await sitemap({ id: String(n) })).map((e) => e.lastModified).filter((d) => d != null).map((d) => new Date(d));
  return dates.reduce<Date | undefined>((max, d) => (!max || d > max ? d : max), undefined);
}

export default async function sitemap({ id }: { id: Promise<string> | string }): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const n = Number(await id);
  if (n >= FIRST_PRODUCT_FILE) {
    const parts = await db.part.findMany({
      where: listedPart,
      select: { slug: true, updatedAt: true },
      orderBy: { id: "asc" },
      skip: (n - FIRST_PRODUCT_FILE) * CHUNK,
      take: CHUNK,
    });
    return parts.map((p) => ({ url: `${base}/parts/${p.slug}`, lastModified: p.updatedAt }));
  }

  const pages = [
    "", "/about", "/reviews", "/our-process", "/get-a-quote", "/price-guide", "/collections", "/guides", ...GUIDES.map((g) => `/guides/${g.slug}`),
    "/warranty", "/warranty-claim", "/shipping-returns", "/faq", "/repair-shops", "/contact", "/privacy", "/terms",
  ];
  const catalog = await allCatalogPaths();
  const toEntry = (p: { path: string; lastModified?: Date }) => ({ url: `${base}${p.path}`, ...(p.lastModified ? { lastModified: p.lastModified } : {}) });
  // Model and model-year pages: /used-engines/{make}/{model}(/{year}); code pages live under /{kind}/code/.
  const deep = (p: { path: string }) => p.path.split("/").filter(Boolean).length >= 3 && !p.path.includes("/code");
  if (n === 1) return catalog.filter(deep).map(toEntry);
  const codes: { path: string; lastModified?: Date }[] = [];
  for (const kind of Object.keys(KINDS) as Kind[]) {
    const list = await codesFor(kind);
    if (!list.length) continue;
    const newest = list.reduce((d, c) => (c.updated > d ? c.updated : d), list[0].updated);
    codes.push({ path: `/${kind}/code`, lastModified: newest }, ...list.map((c) => ({ path: codePath(kind, c.code), lastModified: c.updated })));
  }
  const moved = await collectionRedirects();
  const collections = (await db.collection.findMany({ where: { count: { gte: 3 } }, select: { slug: true, updatedAt: true } })).filter((c) => !moved.has(c.slug));
  return [
    ...pages.map((p) => ({ url: `${base}${p}` })),
    ...GROUPS.map((g) => ({ url: `${base}/collections/${g.slug}` })),
    ...collections.map((c) => ({ url: `${base}/collections/${c.slug}`, lastModified: c.updatedAt })),
    ...[...catalog.filter((p) => !deep(p)), ...codes].map(toEntry),
  ];
}
