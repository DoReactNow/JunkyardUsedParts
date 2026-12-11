import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { BUSINESS, siteUrl, smsWithBody } from "@/lib/business";
import { KINDS, catalogPath, drivetrainMismatch, fitTitle, fromText, lowestPrice, pageStats, popularListings, type PageStats, isIndexable, listingsFor, makesFor, modelsFor, resolveMake, resolveModel, yearsFor, type Facet, type Kind } from "@/lib/catalog";
import { money, partUrl } from "@/lib/inventory";
import { codeOf, codePath, codesFor } from "@/lib/codes";
import { specsFor } from "@/lib/specs";
import { PageHero, PageShell } from "./site-chrome";
import { PartCard } from "./part-card";
import { VinCheck } from "./vin-check";
import { AssuranceStrip } from "./assurance";
import { CodeLinks } from "./code-page";
import { ChatIcon } from "./icons";

type Params = { make?: string; model?: string; year?: string };

/** Looks up what the URL points at; notFound() for slugs with no listings. */
async function resolve(kind: Kind, p: Params) {
  const make = p.make ? await resolveMake(kind, p.make) : null;
  if (p.make && !make) notFound();
  const model = make && p.model ? await resolveModel(kind, make.name, p.model) : null;
  if (p.model && !model) notFound();
  const year = p.year ? Number(p.year) : undefined;
  if (p.year && (!/^(19|20)\d{2}$/.test(p.year) || !model)) notFound();
  // An old spelling of the model ("f-150", "truck-f150") → the one page for it
  if (model && p.model !== model.slug) permanentRedirect(catalogPath(kind, make!.name, model.name, year));
  if (year && model && !(await yearsFor(kind, make!.name, model.names)).some((y) => y.name === p.year)) notFound();
  return { make, model, year };
}

function heading(kind: Kind, r: Awaited<ReturnType<typeof resolve>>) {
  const k = KINDS[kind];
  const vehicle = [r.year, r.make?.name, r.model?.name].filter(Boolean).join(" ");
  return { vehicle, title: vehicle ? `Used ${vehicle} ${k.plural}` : `Used ${k.plural}` };
}

export async function catalogMetadata(kind: Kind, p: Params): Promise<Metadata> {
  const r = await resolve(kind, p);
  const k = KINDS[kind];
  const { vehicle, title } = heading(kind, r);
  const facet = r.year
    ? (await yearsFor(kind, r.make!.name, r.model!.names)).find((y) => y.name === String(r.year))
    : (r.model ?? r.make);
  const from = facet ? fromText(facet.from) : "";
  const level = r.year ? "year" : r.model ? "model" : r.make ? "make" : "hub";
  const indexable = isIndexable(level, facet?.count ?? 0);
  return {
    ...(indexable ? {} : { robots: { index: false, follow: true } }),
    title: fitTitle(title, from, BUSINESS.name),
    description: `${vehicle ? `${vehicle} used ${k.singular}s` : `Used ${k.singular}s`}${from}, VIN-matched, with a ${BUSINESS.warrantyAdj} warranty and photos before you buy. Shipped nationwide by ${BUSINESS.name}.`,
    alternates: { canonical: catalogPath(kind, r.make?.name, r.model?.name, r.year) },
  };
}

function FacetLinks({ title, items, href }: { title: string; items: Facet[]; href: (f: Facet) => string }) {
  if (!items.length) return null;
  return (
    <section className="mt-10">
      <h2 className="font-serif text-[2rem] leading-none">{title}</h2>
      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {items.map((f) => (
          <li key={f.slug}>
            <Link href={href(f)} className="block rounded-xl border border-line bg-white px-4 py-3 text-sm shadow-card transition hover:-translate-y-0.5 hover:border-gold/60">
              <span className="block truncate font-semibold">{f.name}</span>
              <span className="mt-0.5 block text-xs text-steel">{f.count} available · {f.from > 0 ? <>from <span className="font-semibold text-ink">{money(f.from)}</span></> : "price by text"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "5th" when the specs say which VIN character carries the engine code ("VIN F, 5th digit"), else null. */
function vinDigit(specs: string[]) {
  const counts = new Map<string, number>();
  for (const sp of specs) {
    const d = sp.match(/\b(\d{1,2})(?:st|nd|rd|th)\s+digit\b/i)?.[1];
    if (d) counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  const d = [...counts.entries()].sort((x, y) => y[1] - x[1])[0]?.[0];
  if (!d) return null;
  const n = Number(d);
  return `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
}

/** A spec row; linked to its code page (/used-transmissions/code/4l60e) when one exists. */
function SpecText({ kind, spec, codes, make, year }: { kind: Kind; spec: string; codes: Set<string>; make: string; year: number }) {
  const code = codeOf(kind, spec, make, year);
  if (!code || !codes.has(code)) return <>{spec}</>;
  return <Link href={codePath(kind, code)} className="font-medium underline decoration-gold/60 underline-offset-2 hover:decoration-gold">{spec}</Link>;
}

/**
 * Factory engine or transmission options for the vehicle on this page (from src/data/specs.json):
 * real fitment facts that differ from page to page, instead of shared boilerplate.
 */
function FitmentFacts({ kind, make, model, year, years, codes }: { kind: Kind; make: string; model: string; year?: number; years: Facet[]; codes: Set<string> }) {
  const k = KINDS[kind];
  const rows = (year ? [year] : years.map((y) => Number(y.name)))
    .map((y) => ({ year: y, specs: specsFor(y, make, model, k.partType).filter((spec) => !drivetrainMismatch({ model, spec })) }))
    .filter((r) => r.specs.length);
  if (!rows.length) return null;
  const vehicle = year ? `${year} ${make} ${model}` : `${make} ${model}`;
  const engine = k.partType === "Engine";
  const digit = engine ? vinDigit(rows.flatMap((r) => r.specs)) : null;
  return (
    <section className="mt-12">
      <h2 className="font-serif text-[2rem] leading-none">{year ? `${vehicle} ${k.singular} options` : `${vehicle} ${k.singular} options by year`}</h2>
      <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-ink/75">
        {engine ? (
          <>
            {digit
              ? `On the ${vehicle}, the ${digit} character of the VIN identifies the engine, so your VIN tells us which one your vehicle left the factory with. `
              : "Your VIN tells us which engine your vehicle left the factory with. "}
            <Link href="/guides/vin-decoder-engine-code-lookup" className="font-semibold underline">How to find your engine code</Link>.
          </>
        ) : (
          <>The right transmission depends on the engine and drivetrain (4x2 or 4x4). Send us your VIN and we match the exact one before it ships.</>
        )}
      </p>
      {year ? (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {rows[0].specs.map((sp) => (
            <li key={sp} className="rounded-xl border border-line bg-white px-4 py-3 text-sm"><SpecText kind={kind} spec={sp} codes={codes} make={make} year={rows[0].year} /></li>
          ))}
        </ul>
      ) : (
        <dl className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white text-sm">
          {rows.slice(0, 30).map((r) => (
            <div key={r.year} className="grid gap-1 px-4 py-3 sm:grid-cols-[64px_1fr]">
              <dt className="font-semibold">{r.year}</dt>
              <dd className="text-steel">
                {[...r.specs].sort((x, y) => Number(codes.has(codeOf(kind, y, make, r.year) ?? "")) - Number(codes.has(codeOf(kind, x, make, r.year) ?? ""))).slice(0, 6).map((sp, i) => (
                  <span key={sp}>{i > 0 && " · "}<SpecText kind={kind} spec={sp} codes={codes} make={make} year={r.year} /></span>
                ))}
                {r.specs.length > 6 ? ` · +${r.specs.length - 6} more` : ""}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

const miles = (n: number) => `${Math.round(n / 1000).toLocaleString("en-US")}K`;
const range = ([a, b]: [number, number], fmt: (n: number) => string) => (a === b ? fmt(a) : `${fmt(a)} to ${fmt(b)}`);
const cleanSpec = (s: string) => s.replace(/[()]/g, "").replace(/\s*,\s*/g, ", ").replace(/\s+/g, " ").trim();

/**
 * "At a glance" for a model or model-year page, written from what that page actually lists (how many units,
 * which years, the price and mileage spread, the most common configurations), so no two pages say the same thing.
 */
function AtAGlance({ kind, vehicle, s }: { kind: Kind; vehicle: string; s: PageStats }) {
  if (!s.count) return null;
  const k = KINDS[kind];
  const noun = s.count === 1 ? k.singular : `${k.singular}s`;
  const facts: string[] = [];
  facts.push(
    `We have ${s.count.toLocaleString("en-US")} used ${vehicle} ${noun} listed${s.years && s.years[0] !== s.years[1] ? `, covering the ${s.years[0]}–${s.years[1]} model years` : ""}.`,
  );
  if (s.price) {
    facts.push(
      s.priced === s.count
        ? `Every one has an upfront price: ${range(s.price, money)}.`
        : `${s.priced.toLocaleString("en-US")} have an upfront price (${range(s.price, money)}); for the other ${(s.count - s.priced).toLocaleString("en-US")} we quote by text.`,
    );
  } else {
    facts.push("These are priced by text: send your VIN and we reply with a delivered price.");
  }
  if (s.miles && s.miles[0] !== s.miles[1]) {
    facts.push(`Donor mileage runs from ${miles(s.miles[0])} to ${miles(s.miles[1])} miles, so you can trade price against miles.`);
  } else if (s.miles) {
    facts.push(`Donor mileage is about ${miles(s.miles[0])} miles.`);
  }
  return (
    <section className="mt-10 rounded-2xl border border-line bg-white p-6 shadow-card">
      <h2 className="font-serif text-[1.7rem] leading-none">{vehicle} {k.plural.toLowerCase()} at a glance</h2>
      <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-ink/80">{facts.join(" ")}</p>
      {s.specs.length > 1 && (
        <>
          <h3 className="mt-5 text-sm font-semibold uppercase tracking-wider text-steel">Most listed configurations</h3>
          <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
            {s.specs.map((x) => (
              <li key={x.spec} className="flex justify-between gap-3 rounded-lg bg-paper px-3 py-2">
                <span className="min-w-0 truncate">{cleanSpec(x.spec)}</span>
                <span className="shrink-0 font-semibold tabular-nums">{x.count}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export async function CatalogPage({ kind, params }: { kind: Kind; params: Params }) {
  const r = await resolve(kind, params);
  const k = KINDS[kind];
  const { vehicle, title } = heading(kind, r);
  const f = { make: r.make?.name, model: r.model?.name, models: r.model?.names, year: r.year };

  const [latest, makes, models, years, codeList, stats] = await Promise.all([
    r.model ? listingsFor(kind, f) : Promise.resolve([]),
    r.make ? Promise.resolve([]) : makesFor(kind),
    r.make && !r.model ? modelsFor(kind, r.make.name) : Promise.resolve([]),
    r.model && !r.year ? yearsFor(kind, r.make!.name, r.model.names) : Promise.resolve([]),
    r.model ? codesFor(kind) : Promise.resolve([]),
    r.model ? pageStats(kind, r.make!.name, r.model.names, r.year) : Promise.resolve(null),
  ]);
  // Model and year pages list their own units, newest first; hub and make pages lead with the most-stocked makes/models.
  const listings = r.model ? latest : r.make ? await popularListings(kind, models, r.make.name) : await popularListings(kind, makes);
  const codes = new Set(codeList.map((c) => c.code));
  const facets = r.year ? null : r.model ? years : r.make ? models : makes;
  const total = r.year
    ? (await yearsFor(kind, r.make!.name, r.model!.names)).find((y) => y.name === String(r.year))!.count
    : (facets ?? []).reduce((n, x) => n + x.count, 0);
  const from = lowestPrice(...listings.map((p) => p.price), ...(facets ?? []).map((x) => x.from));
  const allHref = `/parts?${new URLSearchParams({ type: k.partType, ...(f.year ? { year: String(f.year) } : {}), ...(f.make ? { make: f.make } : {}), ...(f.model ? { model: f.model } : {}) })}`;

  const crumbs = [
    { name: "Home", href: "/" },
    { name: `Used ${k.plural}`, href: catalogPath(kind) },
    ...(r.make ? [{ name: r.make.name, href: catalogPath(kind, r.make.name) }] : []),
    ...(r.model ? [{ name: r.model.name, href: catalogPath(kind, r.make!.name, r.model.name) }] : []),
    ...(r.year ? [{ name: String(r.year), href: catalogPath(kind, r.make!.name, r.model!.name, r.year) }] : []),
  ];
  const what = vehicle ? `${vehicle} ${k.singular}` : `${k.singular}`;
  const faq = [
    {
      q: `Will a used ${what} fit my vehicle?`,
      a: `Send us your VIN with your order or before it. We read the factory engine code, drivetrain and options from it and confirm the ${k.singular} matches before it leaves our yard.`,
    },
    {
      q: `How much is a used ${what}?`,
      a: `${from > 0 ? `Prices for a used ${what} currently start at ${money(from)}.` : `Text us your VIN for a price on a used ${what}.`} Every unit is listed with its own donor mileage and price, and each includes a ${BUSINESS.warrantyAdj} warranty and free freight to a repair shop. Home delivery is priced by text before shipping.`,
    },
    { q: "Can I get photos of the unit first?", a: "Yes. Text us the stock number and we'll send pictures of the actual unit you'd be buying." },
    { q: "When will it arrive?", a: `Most freight deliveries arrive ${BUSINESS.deliveryDays} after ordering. We ship to all 50 states and text you tracking.` },
    { q: "What happens if it's faulty?", a: `Report it within ${BUSINESS.replacementDays} days of delivery. For an approved claim we collect it and ship a replacement, freight paid by us, or refund you if none is available.` },
  ];
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: `${siteUrl()}${c.href}` })),
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      itemListElement: listings.slice(0, 12).map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${siteUrl()}${partUrl(p)}`, name: p.title })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
    },
  ];

  return (
    <PageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero crumbs={crumbs} eyebrow={`Used ${k.plural.toLowerCase()}`} title={<>{title} <span className="text-gold-grad">for sale</span></>}>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
          <span><b className="text-white">{total.toLocaleString()}</b> listed online · more via our {BUSINESS.networkSize} network</span>
          {from > 0 ? <span>From <b className="text-gold-light">{money(from)}</b></span> : <span>Price by text</span>}
          <span>{BUSINESS.warrantyAdj} warranty</span>
          <span>Free delivery to shops</span>
        </div>
      </PageHero>

      <AssuranceStrip />

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:px-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          <p className="max-w-3xl text-[16.5px] leading-relaxed text-ink/75">
            {vehicle
              ? `Shop used ${what}s with real donor mileage and upfront prices${fromText(from)}. We confirm the fit against your VIN before shipping, include a ${BUSINESS.warrantyAdj} warranty and ship free to your repair shop. Want to see the unit? Ask and we'll text photos.`
              : `Inspected used ${k.singular}s for domestic, Asian and European cars, trucks and SUVs. Choose your make to narrow it down, or run your VIN through the fit check. Every used ${k.singular} has a ${BUSINESS.warrantyAdj} warranty and ships free to repair shops.`}
          </p>

          {stats && <AtAGlance kind={kind} vehicle={vehicle} s={stats} />}

          {facets && (
            <FacetLinks
              title={r.model ? `${r.make!.name} ${r.model.name} ${k.plural} by year` : r.make ? `${r.make.name} ${k.plural} by model` : `Used ${k.plural} by make`}
              items={facets}
              href={(x) => (r.model ? catalogPath(kind, r.make!.name, r.model.name, Number(x.name)) : r.make ? catalogPath(kind, r.make.name, x.name) : catalogPath(kind, x.name))}
            />
          )}

          <section className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-serif text-[2rem] leading-none">{r.model ? `${vehicle} ${k.plural}` : `Popular ${vehicle ? `${vehicle} ` : ""}${k.plural.toLowerCase()}`}</h2>
              {total > listings.length && <Link href={allHref} className="text-sm font-semibold underline">See all {total.toLocaleString()} →</Link>}
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {listings.map((p) => <PartCard key={p.id} part={p} />)}
            </div>
          </section>

          {!r.make && <CodeLinks kind={kind} />}
          {r.make && !r.model && <CodeLinks kind={kind} make={r.make.name} title={`${r.make.name} ${kind === "used-engines" ? "engines" : "transmissions"} by ${kind === "used-engines" ? "engine" : "model"}`} />}

          {r.model && <FitmentFacts kind={kind} make={r.make!.name} model={r.model.name} year={r.year} years={years} codes={codes} />}

          <section className="mt-12">
            <h2 className="font-serif text-[2rem] leading-none">Questions</h2>
            <div className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
              {faq.map((x) => (
                <div key={x.q} className="p-5">
                  <h3 className="font-semibold">{x.q}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-steel">{x.a}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-32 lg:self-start">
          <div className="card p-5">
            <div className="eyebrow">Will it fit?</div>
            <h2 className="mt-1 font-display text-xl font-bold">Check your VIN</h2>
            <p className="mb-3 text-sm text-steel">Enter your VIN to see which {k.singular}s match.</p>
            <VinCheck partType={k.partType} />
          </div>
          <div className="rounded-2xl bg-ink p-5 text-white">
            <div className="font-display text-xl font-bold">Not finding it?</div>
            <p className="mt-1 text-sm text-white/65">Only part of what we can get is listed online. Send your VIN and we&apos;ll look further.</p>
            <a href={smsWithBody(`Hi, I need a used ${what}. My VIN is: `)} className="btn-gold mt-4 w-full text-sm">
              <ChatIcon /> Text {BUSINESS.smsDisplay}
            </a>
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
