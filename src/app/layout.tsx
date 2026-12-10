import type { Metadata } from "next";
import { Inter, Saira_Condensed } from "next/font/google";
import "./globals.css";
import { BUSINESS } from "@/lib/business";
import { BusinessSchema } from "@/components/business-schema";
import { SiteTracker } from "@/components/site-tracker";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const saira = Saira_Condensed({ variable: "--font-saira", subsets: ["latin"], weight: ["600", "700", "800"] });

// Google Tag Manager container for this site only (NEXT_PUBLIC_GTM_ID). Never loaded on /admin.
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID?.trim();
const googleTag = GTM_ID
  ? `if (!location.pathname.startsWith("/admin")) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({"gtm.start": Date.now(), event: "gtm.js"});
  var s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtm.js?id=${GTM_ID}";
  document.head.appendChild(s);
}`
  : "";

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
      <head>{googleTag ? <script dangerouslySetInnerHTML={{ __html: googleTag }} /> : null}</head>
      <body className={`${inter.variable} ${saira.variable} font-sans antialiased`}>
        <BusinessSchema />
        <SiteTracker />
        {children}
      </body>
    </html>
  );
}
