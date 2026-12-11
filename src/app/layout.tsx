import type { Metadata } from "next";
import { Inter, Saira_Condensed } from "next/font/google";
import "./globals.css";
import { BUSINESS } from "@/lib/business";
import { BusinessSchema } from "@/components/business-schema";
import { SiteTracker } from "@/components/site-tracker";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const saira = Saira_Condensed({ variable: "--font-saira", subsets: ["latin"], weight: ["600", "700", "800"] });

// Google tag for this site's container (GTM-N77TVX9G; the GTM_ID repository variable can override it).
// Same as Google's snippet: gtm.js loaded async + dataLayer/gtag set up. One tag per page, first thing in <head>.
// Never loaded on /admin, so staff pages and customer details stay out of analytics.
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID?.trim() || "GTM-N77TVX9G";
const googleTag = `if (!location.pathname.startsWith("/admin")) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(){dataLayer.push(arguments);};
  gtag("js", new Date());
  var s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtm.js?id=${GTM_ID}";
  document.head.appendChild(s);
}`;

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

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: googleTag }} />
      </head>
      <body className={`${inter.variable} ${saira.variable} font-sans antialiased`}>
        <BusinessSchema />
        <SiteTracker />
        {children}
      </body>
    </html>
  );
}
