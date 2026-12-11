import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  turbopack: { root: path.join(__dirname) },
  // the yearly sales sheet is uploaded through a server action
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
  // Docker image for the VPS (see Dockerfile)
  output: "standalone",
  // don't advertise the framework in every response
  poweredByHeader: false,
  // Security headers on every response. No full Content-Security-Policy yet (Google Tag Manager loads
  // third-party scripts); frame-ancestors only stops other sites from framing these pages.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
        ],
      },
      // Staff pages are never indexed (the pages also say so, and robots.txt disallows them).
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      // Photos and brand files aren't content-hashed, so a week (not a year) lets a replaced file show up.
      ...["/img/:path*", "/brand/:path*"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      })),
    ];
  },
  // Sitemap index. Next.js won't allow an app/sitemap.xml route beside app/sitemap.ts (which serves the
  // split files at /sitemap/N.xml), so the index lives at /sitemap-index.xml and /sitemap.xml shows it.
  async rewrites() {
    return [{ source: "/sitemap.xml", destination: "/sitemap-index.xml" }];
  },
  // One public address for the index: requests for the internal path go to /sitemap.xml.
  async redirects() {
    return [{ source: "/sitemap-index.xml", destination: "/sitemap.xml", permanent: true }];
  },
};

export default nextConfig;
