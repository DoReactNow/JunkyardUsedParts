// Sitemap index, served at /sitemap.xml through a rewrite in next.config.ts: one URL to submit in Search Console and Bing, listing the split sitemaps
// (/sitemap/0.xml for site and catalog pages, /sitemap/1.xml onward for product pages). Next.js serves those
// files from sitemap.ts but does not build an index for them, and tools probe /sitemap.xml first.
import { siteUrl } from "@/lib/business";
import { sitemapLastModified, sitemapsInUse } from "../sitemap";

export const dynamic = "force-dynamic";

export async function GET() {
  const base = siteUrl();
  const ids = await sitemapsInUse();
  // <lastmod> per file = the newest date of any URL in it, so crawlers can tell which files changed.
  const lastmods = await Promise.all(ids.map(({ id }) => sitemapLastModified(id)));
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${ids
  .map(({ id }, i) => {
    const at = lastmods[i];
    return `  <sitemap><loc>${base}/sitemap/${id}.xml</loc>${at ? `<lastmod>${at.toISOString()}</lastmod>` : ""}</sitemap>`;
  })
  .join("\n")}
</sitemapindex>
`;
  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
