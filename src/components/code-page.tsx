import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { BUSINESS, siteUrl, smsWithBody } from "@/lib/business";
import { KINDS, catalogPath, fitTitle, fromText, modelsFor, type Kind } from "@/lib/catalog";
import { codeAbout, codeName, codePath, codeType, codesFor, listingsForCode, vehiclesWithCode } from "@/lib/codes";
import { money, partUrl } from "@/lib/inventory";
import { AssuranceStrip } from "./assurance";
import { ChatIcon } from "./icons";
import { PartCard } from "./part-card";
import { PageHero, PageShell } from "./site-chrome";

const label = codeName;

async function resolveCode(kind: Kind, raw: string) {
  const code = raw.toUpperCase();
  const facet = (await codesFor(kind)).find((c) => c.code === code);
  if (!facet) notFound();
  if (raw !== code.toLowerCase()) permanentRedirect(codePath(kind, code));
  return facet;
}

export async function codeMetadata(kind: Kind, raw: string): Promise<Metadata> {
  const f = await resolveCode(kind, raw);
  const k = KINDS[kind];
  const name = label(kind, f.code, f.size);
  return {
    title: fitTitle(`Used ${name} ${k.plural}`, fromText(f.from), BUSINESS.name),
    description: `${f.count} used ${name} ${k.singular}s listed${fromText(f.from)}, VIN-matched before shipping, with a ${BUSINESS.warrantyAdj} warranty. Free delivery to repair shops in the lower 48.`,
    alternates: { canonical: codePath(kind, f.code) },
  };
}

export async function CodePage({ kind, code: raw }: { kind: Kind; code: string }) {
  const f = await resolveCode(kind, raw);
  const k = KINDS[kind];
  const engine = kind === "used-engines";
  const name = label(kind, f.code, f.size);
  const listings = await listingsForCode(kind, f.code);
  const vehicles = vehiclesWithCode(kind, f.code);
  // Link a vehicle only when its catalog page exists (it has listings); otherwise plain text.
  const pages = new Set(
    (await Promise.all([...new Set(vehicles.map((v) => v.make))].map(async (make) => (await modelsFor(kind, make)).map((m) => catalogPath(kind, make, m.name))))).flat(),
  );
  const crumbs = [
    { name: "Home", href: "/" },
    { name: `Used ${k.plural}`, href: catalogPath(kind) },
    { name: engine ? "By engine code" : "By transmission model", href: `/${kind}/code` },
    { name: codeType(kind, f.code) === "family" ? name : f.code, href: codePath(kind, f.code) },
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
      itemListElement: listings.slice(0, 24).map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${siteUrl()}${partUrl(p)}`, name: p.title })),
    },
  ];

  return (
    <PageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero crumbs={crumbs} eyebrow={engine ? "Used engines by engine code" : "Used transmissions by model"} title={<>Used {name} {k.plural.toLowerCase()} <span className="text-gold-grad">for sale</span></>}>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
          <span><b className="text-white">{f.count}</b> listed online</span>
          <span>{f.from > 0 ? <>{money(f.from)}{f.to > f.from ? ` – ${money(f.to)}` : ""}</> : "Price by text"}</span>
          <span>{BUSINESS.warrantyAdj} warranty</span>
          <span>Free delivery to shops</span>
        </div>
      </PageHero>

      <AssuranceStrip />

      <div className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <p className="max-w-3xl text-[16.5px] leading-relaxed text-ink/75">
          {codeAbout(kind, f.code, f.size)}
        </p>

        <section className="mt-10">
          <h2 className="font-serif text-[2rem] leading-none">{name} {k.plural.toLowerCase()} listed now</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {listings.slice(0, 24).map((p) => <PartCard key={p.id} part={p} />)}
          </div>
        </section>

        {vehicles.length > 0 && (
          <section className="mt-12">
            <h2 className="font-serif text-[2rem] leading-none">Vehicles with the {name}</h2>
            <p className="mt-3 max-w-3xl text-[15px] text-steel">Based on factory fitment records, so some vehicles may be missing. If yours isn&apos;t shown, text us the VIN to check.</p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {vehicles.map((v) => (
                <li key={`${v.make}|${v.model}`}>
                  {pages.has(catalogPath(kind, v.make, v.model)) ? (
                    <Link href={catalogPath(kind, v.make, v.model)} className="block rounded-xl border border-line bg-white px-4 py-3 text-sm transition hover:border-gold/60">
                      <span className="font-semibold">{v.make} {v.model}</span>{" "}
                      <span className="text-steel">{v.from === v.to ? v.from : `${v.from}–${v.to}`}</span>
                    </Link>
                  ) : (
                    <span className="block rounded-xl border border-line/70 px-4 py-3 text-sm">
                      <span className="font-semibold">{v.make} {v.model}</span>{" "}
                      <span className="text-steel">{v.from === v.to ? v.from : `${v.from}–${v.to}`}</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-12 max-w-xl rounded-2xl bg-ink p-6 text-white">
          <div className="font-display text-xl font-bold">Need a different {name}?</div>
          <p className="mt-1 text-sm text-white/65">More units are available than we list. Send your VIN and we&apos;ll search for you.</p>
          <a href={smsWithBody(`Hi, I need a used ${name} ${k.singular}. My VIN is: `)} className="btn-gold mt-4 text-sm">
            <ChatIcon /> Text {BUSINESS.smsDisplay}
          </a>
        </div>
      </div>
    </PageShell>
  );
}

/** Links to every code page, for the hub pages and the /code index. */
export async function CodeLinks({ kind, title, make }: { kind: Kind; title?: string; make?: string }) {
  const codes = (await codesFor(kind)).filter((c) => !make || c.makes.some((m) => m.toLowerCase() === make.toLowerCase()));
  if (!codes.length) return null;
  const engine = kind === "used-engines";
  return (
    <section className="mt-10">
      <h2 className="font-serif text-[2rem] leading-none">{title ?? (engine ? "Shop by engine" : "Shop by transmission model")}</h2>
      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {codes.map((c) => (
          <li key={c.code}>
            <Link href={codePath(kind, c.code)} className="block rounded-xl border border-line bg-white px-4 py-3 text-sm shadow-card transition hover:-translate-y-0.5 hover:border-gold/60">
              <span className="block font-semibold">{label(kind, c.code, c.size)}</span>
              <span className="mt-0.5 block text-xs text-steel">{c.count} available · {c.from > 0 ? <>from <span className="font-semibold text-ink">{money(c.from)}</span></> : "price by text"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export async function CodeIndexPage({ kind }: { kind: Kind }) {
  const k = KINDS[kind];
  const engine = kind === "used-engines";
  const title = engine ? `Used ${k.plural} by engine code` : `Used ${k.plural} by transmission model`;
  const crumbs = [
    { name: "Home", href: "/" },
    { name: `Used ${k.plural}`, href: catalogPath(kind) },
    { name: engine ? "By engine code" : "By transmission model", href: `/${kind}/code` },
  ];
  return (
    <PageShell>
      <PageHero crumbs={crumbs} eyebrow={`Used ${k.plural.toLowerCase()}`} title={<>{title}</>} />
      <div className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <p className="max-w-3xl text-[16.5px] leading-relaxed text-ink/75">
          {engine
            ? "Shopping by engine family or code is the quickest way to compare units: 5.7L HEMI, 3.5L EcoBoost, 5.3L Vortec, GM option codes like L83, or Toyota and Nissan codes such as 2GR-FE and VQ35DE. Not sure which one you have? Your VIN will tell us."
            : "Browse by transmission model, such as 4L60E, 6L80, 6R80 or 68RFE, to compare every listed unit side by side. Gear ratios and bell housings vary, so we confirm the exact version with your VIN."}
        </p>
        <CodeLinks kind={kind} title={engine ? "Engine codes" : "Transmission models"} />
      </div>
    </PageShell>
  );
}
