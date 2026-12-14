import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/business";
import { sitemapsInUse } from "./sitemap";

// Built per request so it always uses the runtime SITE_URL and the current number of product sitemaps.
export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const ids = await sitemapsInUse();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/checkout", "/search", "/get-a-quote?stock="] }],
    // The index first, then each file, so crawlers that ignore indexes still find every sitemap.
    sitemap: [`${siteUrl()}/sitemap.xml`, ...ids.map(({ id }) => `${siteUrl()}/sitemap/${id}.xml`)],
  };
}
