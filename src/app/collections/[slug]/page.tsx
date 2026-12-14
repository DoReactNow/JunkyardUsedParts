import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { listPricedFirst, listingName, money } from "@/lib/inventory";
import { BUSINESS, siteUrl, smsWithBody } from "@/lib/business";
import { collectionFacets, collectionNoun, collectionRedirects, getCollection } from "@/lib/collections";
import { statsFor } from "@/lib/catalog";
import { AtAGlance } from "@/components/at-a-glance";
import { PageShell } from "@/components/site-chrome";
import { PartCard } from "@/components/part-card";
import { FitFinder } from "@/components/fit-finder";
import { ChatIcon, ShieldIcon, TruckIcon, SearchIcon } from "@/components/icons";

export const dynamic = "force-dynamic"; // reads the database; nothing to prerender at build time

type Params = Promise<{ slug: string }>;
type SP = Promise<{ year?: string; make?: string; sort?: string; page?: string }>;
const PER_PAGE = 24;

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: SP }): Promise<Metadata> {
  const c = await getCollection((await params).slug);
  if (!c) return {};
  const sp = await searchParams;
  const f = await collectionFacets(c);
  const agg = { _count: f.count, _min: { price: f.minPrice } };
  // Each numbered page lists different units, so it is its own canonical page (pointing page 2+ at page 1 hid
  // those units from search engines). Sorted or filtered views are variants and point at the plain listing.
  const page = Math.max(1, parseInt(sp.page || "1", 10) || 1);
  const variant = Boolean(sp.sort || sp.year || sp.make);
  const paged = page > 1 && !variant;
  return {
    title: `${c.title} for Sale${paged ? ` – Page ${page}` : ""}`,
    description: `${paged ? `Page ${page}: ` : ""}${agg._count.toLocaleString("en-US")} ${c.title.toLowerCase()} in stock${agg._min.price ? ` from ${money(agg._min.price)}` : ""}. VIN-matched, ${BUSINESS.warrantyAdj} warranty, free shipping to your repair shop.`,
    alternates: { canonical: `/collections/${c.slug}${paged ? `?page=${page}` : ""}` },
  };
}

const SORTS: Record<string, { label: string; orderBy: Prisma.PartOrderByWithRelationInput[] }> = {
  "price-asc": { label: "Price: low to high", orderBy: [{ price: "asc" }] },
  "price-desc": { label: "Price: high to low", orderBy: [{ price: "desc" }] },
  "year-desc": { label: "Year: newest first", orderBy: [{ year: "desc" }, { price: "asc" }] },
  "miles-asc": { label: "Lowest mileage", orderBy: [{ mileage: "asc" }] },
};

export default async function CollectionPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { slug } = await params;
  const sp = await searchParams;
  const moved = (await collectionRedirects()).get(slug);
  if (moved) permanentRedirect(moved);
  const c = await getCollection(slug);
  if (!c) notFound();

  const sort = SORTS[sp.sort || ""] ? sp.sort! : "year-desc";
  const page = Math.max(1, parseInt(sp.page || "1", 10) || 1);
  const year = parseInt(sp.year || "", 10) || undefined;
  const where: Prisma.PartWhereInput = { ...c.where, ...(year ? { year } : {}), ...(sp.make ? { make: sp.make } : {}) };

  const filtered = Boolean(year || sp.make);
  const [facets, parts, filteredTotal, stats] = await Promise.all([
    collectionFacets(c),
    listPricedFirst({ where, orderBy: SORTS[sort].orderBy, skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
    filtered ? db.part.count({ where }) : Promise.resolve(null),
    statsFor(`collection-stats:${slug}`, c.where),
  ]);
  const { years, makes, minPrice } = facets;
  const agg = { _count: facets.count };
  const total = filteredTotal ?? facets.count;
  if (!agg._count) notFound();
  const pages = Math.ceil(total / PER_PAGE);
  if (pages && page > pages) notFound(); // past the last page: a real 404, not an empty indexable page
  const link = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const merged = { year: sp.year, make: sp.make, sort: sp.sort, page: undefined, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
    const s = q.toString();
    return `/collections/${slug}${s ? `?${s}` : ""}`;
  };

  const base = siteUrl();
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${base}/` },
        { "@type": "ListItem", position: 2, name: "Collections", item: `${base}/collections` },
        { "@type": "ListItem", position: 3, name: c.title, item: `${base}/collections/${c.slug}` },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: c.title,
      numberOfItems: total,
      itemListElement: parts.map((p, i) => ({ "@type": "ListItem", position: (page - 1) * PER_PAGE + i + 1, url: `${base}/parts/${p.slug}`, name: listingName(p) })),
    },
  ];

  return (
    <PageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="relative overflow-hidden bg-ink text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={c.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#0c2b2c_10%,rgb(12_43_44/0.75)_60%,rgb(12_43_44/0.4))]" />
        <div className="relative mx-auto max-w-7xl px-4 pb-12 pt-9 md:px-6">
          <nav className="flex flex-wrap gap-1.5 text-[13px] text-white/55" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-gold-light">Home</Link><span>/</span>
            <Link href="/collections" className="hover:text-gold-light">Collections</Link><span>/</span>
            <span className="text-white/85">{c.title}</span>
          </nav>
          <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[12.5px] font-semibold">
            <span className="live-dot size-2 rounded-full bg-[#3ecf7a]" /> {agg._count.toLocaleString("en-US")} in stock{minPrice ? ` · from ${money(minPrice)}` : ""}
          </div>
          <h1 className="headline mt-3 max-w-4xl text-[2.6rem] leading-[0.98] sm:text-[3.6rem]">{c.title}</h1>
          <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-white/75">{c.intro}</p>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-white/80">
            <span className="flex items-center gap-2"><SearchIcon className="size-4 text-gold-2" /> VIN-matched fitment</span>
            <span className="flex items-center gap-2"><ShieldIcon className="size-4 text-gold-2" /> {BUSINESS.warrantyAdj} warranty</span>
            <span className="flex items-center gap-2"><TruckIcon className="size-4 text-gold-2" /> Free shipping to shops</span>
          </div>
        </div>
        <div className="hairline-gold" />
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:px-6 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-5 lg:sticky lg:top-44 lg:self-start">
          <form className="rounded-2xl border border-line bg-white p-5 shadow-card" action={`/collections/${slug}`}>
            <div className="text-[15px] font-bold">Filter</div>
            <label className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.14em] text-steel">Year</label>
            <select name="year" defaultValue={sp.year || ""} className="field mt-1.5">
              <option value="">All years</option>
              {years.map((y) => <option key={y.year} value={y.year}>{y.year} ({y._count})</option>)}
            </select>
            {makes.length > 1 && (
              <>
                <label className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.14em] text-steel">Make</label>
                <select name="make" defaultValue={sp.make || ""} className="field mt-1.5">
                  <option value="">All makes</option>
                  {makes.map((m) => <option key={m.make} value={m.make}>{m.make} ({m._count})</option>)}
                </select>
              </>
            )}
            <label className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.14em] text-steel">Sort</label>
            <select name="sort" defaultValue={sort} className="field mt-1.5">
              {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </select>
            <button className="btn-dark mt-5 w-full">Apply</button>
            {(sp.year || sp.make) && <Link href={`/collections/${slug}`} className="mt-3 block text-center text-[13px] font-semibold text-steel hover:text-ink">Clear filters</Link>}
          </form>
          <div className="rounded-2xl bg-ink p-5 text-white">
            <div className="text-[15px] font-bold">Not sure which one fits?</div>
            <p className="mt-1.5 text-[13.5px] text-white/65">Text your VIN. We reply with the exact unit for your vehicle, usually within minutes.</p>
            <a href={smsWithBody(`Hi, I'm looking at ${c.title}. My VIN is: `)} className="btn-gold mt-4 w-full !h-11 text-sm"><ChatIcon /> Text {BUSINESS.smsDisplay}</a>
          </div>
        </aside>

        <div className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 text-[14px] text-steel">
            <span><b className="text-ink">{total.toLocaleString("en-US")}</b> unit{total === 1 ? "" : "s"}{year ? ` for ${year}` : ""}{sp.make ? ` · ${sp.make}` : ""}</span>
            {pages > 1 && <span>Page {page} of {pages}</span>}
          </div>
          {parts.length ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {parts.map((p) => <PartCard key={p.id} part={p} />)}
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-white p-8 text-center">Nothing for that filter. <Link className="font-bold text-gold-dark" href={`/collections/${slug}`}>Show all</Link></div>
          )}
          {pages > 1 && (
            <nav className="mt-10 flex flex-wrap items-center justify-center gap-2" aria-label="Pages">
              {page > 1 && <Link className="btn-ghost !h-10" href={link({ page: String(page - 1) })}>← Previous</Link>}
              {Array.from({ length: Math.min(pages, 7) }, (_, i) => {
                const n = Math.min(Math.max(1, page - 3), Math.max(1, pages - 6)) + i;
                return (
                  <Link key={n} href={link({ page: String(n) })} className={`grid size-10 place-items-center rounded-lg text-sm font-semibold ${n === page ? "bg-ink text-white" : "border border-line bg-white hover:border-ink"}`}>{n}</Link>
                );
              })}
              {page < pages && <Link className="btn-ghost !h-10" href={link({ page: String(page + 1) })}>Next →</Link>}
            </nav>
          )}
          {/* Summary of the whole collection, on the plain first page only (pages 2+ and filtered views would repeat it) */}
          {page === 1 && !filtered && !sp.sort && (
            <AtAGlance
              heading={`${c.title} at a glance`}
              what={`used ${collectionNoun(c.title)}`}
              s={stats}
              rowsTitle="Most listed makes"
              rows={[...makes].sort((a, b) => b._count - a._count).slice(0, 6).map((m) => ({ label: m.make, count: m._count }))}
            />
          )}
          <div className="mt-12">
            <FitFinder defaultType={c.partType === "Transmission" ? "Transmission" : "Engine"} />
          </div>
        </div>
      </div>
    </PageShell>
  );
}
