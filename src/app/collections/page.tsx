import type { Metadata } from "next";
import Link from "next/link";
import { money } from "@/lib/inventory";
import { collectionRedirects, groupStats, topCollections } from "@/lib/collections";
import { PageHero, PageShell } from "@/components/site-chrome";

export const dynamic = "force-dynamic"; // reads the database; nothing to prerender at build time
export const metadata: Metadata = {
  title: "All Collections: Used Engines & Transmissions",
  description: "Browse every collection of used engines and transmissions by make, engine family and transmission code.",
  alternates: { canonical: "/collections" },
};

export default async function CollectionsIndex() {
  const [groups, engines, trans, moved] = await Promise.all([groupStats(), topCollections("engine", 60), topCollections("transmission", 60), collectionRedirects()]);
  const list = (title: string, rows: { slug: string; title: string; count: number; minPrice: number | null }[]) => (
    <section className="mt-12">
      <h2 className="headline text-[2rem]">{title}</h2>
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((c) => (
          <Link key={c.slug} href={moved.get(c.slug) ?? `/collections/${c.slug}`} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3 transition hover:border-gold hover:shadow-card">
            <span className="min-w-0">
              <span className="block truncate text-[14.5px] font-semibold">{c.title.replace(/\s+for sale$/i, "")}</span>
              <span className="block text-[12.5px] text-steel">{c.count.toLocaleString("en-US")} in stock{c.minPrice ? ` · from ${money(c.minPrice)}` : ""}</span>
            </span>
            <span aria-hidden className="text-steel">→</span>
          </Link>
        ))}
      </div>
    </section>
  );
  return (
    <PageShell>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Collections", href: "#" }]} eyebrow="Shop the whole catalog" title="All Collections">
        Every engine and transmission we list, grouped by make, engine family and transmission code.
      </PageHero>
      <div className="mx-auto max-w-7xl px-4 pb-20 md:px-6">
        {list("By make", groups.filter((g) => g.count).map((g) => ({ slug: g.slug, title: `Used ${g.title}`, count: g.count, minPrice: g.from })))}
        {engines.length > 0 && list("Engine collections", engines)}
        {trans.length > 0 && list("Transmission collections", trans)}
      </div>
    </PageShell>
  );
}
