import type { Metadata } from "next";
import Link from "next/link";
import { PageHero, PageShell } from "@/components/site-chrome";
import { smsWithBody } from "@/lib/business";
import { ChatIcon } from "@/components/icons";

// Every 404 (unknown URLs, sold or removed listings, pages past the end of a collection) gets its own title,
// not the home page's, and stays out of search results.
export const metadata: Metadata = {
  title: "Page not found",
  description: "This page doesn't exist or the listing has been removed. Search our used engines and transmissions, or text us your VIN.",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <PageShell>
      <PageHero crumbs={[{ name: "Home", href: "/" }]} eyebrow="404" title="We couldn't find that page">
        <p className="max-w-2xl text-[16.5px] text-white/75">The link may be old, or the unit may have sold. The right part is usually still available.</p>
      </PageHero>
      <div className="mx-auto flex max-w-7xl flex-wrap gap-3 px-4 py-12 md:px-6">
        <Link href="/used-engines" className="btn-dark">Used engines</Link>
        <Link href="/used-transmissions" className="btn-dark">Used transmissions</Link>
        <a href={smsWithBody("Hi, I need a part. My VIN is: ")} className="btn-gold" data-track="text_click"><ChatIcon /> Text us your VIN</a>
      </div>
    </PageShell>
  );
}
