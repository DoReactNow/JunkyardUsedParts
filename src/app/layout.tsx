import type { Metadata } from "next";
import { headers } from "next/headers";
import { Inter, Saira_Condensed } from "next/font/google";
import "./globals.css";
import { BUSINESS } from "@/lib/business";
import { BusinessSchema } from "@/components/business-schema";
import { SiteTracker } from "@/components/site-tracker";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const saira = Saira_Condensed({ variable: "--font-saira", subsets: ["latin"], weight: ["600", "700", "800"] });

// Google tag for this site's container (GTM-N77TVX9G; the GTM_ID repository variable can override it).
// Google's snippet exactly as given, first in <head>, once per page. Left off /admin (staff pages hold
// customer details); the path comes from src/proxy.ts.
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID?.trim() || "GTM-N77TVX9G";
// GA4 property "Junkyard Used Parts" (web stream junkyardusedparts.com), loaded directly with gtag.js so it
// doesn't depend on the container's setup. Don't also add a GA4 tag with this ID inside GTM: pages would count twice.
const GA4_ID = process.env.NEXT_PUBLIC_GA4_ID?.trim() || "G-F8772WKB7Z";
const GTAG_INIT = `window.dataLayer = window.dataLayer || [];\nfunction gtag(){dataLayer.push(arguments);}\ngtag('js', new Date());\ngtag('config', '${GA4_ID}');`;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "https://junkyardusedparts.com"),
  title: {
    default: `Used Engines & Transmissions for Sale | ${BUSINESS.name}`,
    template: `%s | ${BUSINESS.name}`,
  },
  openGraph: { images: ["/brand/og.png"], siteName: BUSINESS.name },
  alternates: { canonical: "./" },
  description:
    "Buy inspected used engines and transmissions with VIN-matched fitment, a 3-month warranty and free shipping to your repair shop. Compare real mileage options and prices, then order online or text us your VIN.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const path = (await headers()).get("x-pathname") ?? "";
  const withTag = !path.startsWith("/admin");
  return (
    <html lang="en">
      <head>
        {withTag ? (
          <>
            <script async src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`}></script>
            <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`}></script>
            <script dangerouslySetInnerHTML={{ __html: GTAG_INIT }} />
          </>
        ) : null}
      </head>
      <body className={`${inter.variable} ${saira.variable} font-sans antialiased`}>
        <BusinessSchema />
        <SiteTracker />
        {children}
      </body>
    </html>
  );
}
