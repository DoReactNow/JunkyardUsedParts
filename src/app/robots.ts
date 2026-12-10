import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/business";
import { generateSitemaps } from "./sitemap";

// Built per request so it always uses the runtime SITE_URL and the current number of product sitemaps.
export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const ids = await generateSitemaps();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/checkout", "/search"] }],
    sitemap: ids.map(({ id }) => `${siteUrl()}/sitemap/${id}.xml`),
  };
}
