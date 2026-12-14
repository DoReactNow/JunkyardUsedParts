import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { findMatches, listPricedFirst } from "@/lib/inventory";
import { cleanVin, decodeVin, isVin } from "@/lib/vin";
import { looksLikeRef } from "@/lib/refs";
import { BUSINESS, smsWithBody } from "@/lib/business";
import { PageHero, PageShell } from "@/components/site-chrome";
import { PartCard } from "@/components/part-card";
import { QuoteForm } from "@/components/quote-form";
import { FitFinder } from "@/components/fit-finder";
import { ChatIcon } from "@/components/icons";
import { TrackData } from "@/components/track-data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Search used engines & transmissions", robots: { index: false } };

type SP = Promise<{ q?: string; page?: string }>;
const PER_PAGE = 24;

const STOP = new Set(["used", "for", "sale", "the", "a", "an", "and", "my", "engine", "engines", "motor", "transmission", "transmissions", "trans", "l"]);

function typeFrom(q: string): "Engine" | "Transmission" | null {
  if (/\b(trans|transmission|gearbox|tranny)/i.test(q)) return "Transmission";
  if (/\b(engine|motor)\b/i.test(q)) return "Engine";
  return null;
}

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = (sp.q || "").trim().slice(0, 120);
  const page = Math.max(1, parseInt(sp.page || "1", 10) || 1);
  const vin = cleanVin(q);

  if (q && looksLikeRef(q)) redirect(`/ref?q=${encodeURIComponent(q)}`);

  // ── VIN: decode it and show the listings that fit ──
  if (isVin(vin)) {
    const vehicle = await decodeVin(vin).catch(() => null);
    const [engines, trans] = vehicle
      ? await Promise.all([findMatches({ vehicle, partType: "Engine", limit: 9 }), findMatches({ vehicle, partType: "Transmission", limit: 9 })])
      : [[], []];
    return (
      <PageShell>
        <TrackData type="vin_lookup" meta={{ found: engines.length + trans.length }} />
        <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "VIN lookup", href: "#" }]} eyebrow={`VIN ${vin}`} title={vehicle ? vehicle.summary : "We couldn't decode that VIN"}>
          {vehicle
            ? engines.length + trans.length
              ? "These listings match your vehicle's year, make, model and engine size. We confirm the exact fit against your full VIN before anything ships."
              : "We don't have a listing online for this vehicle right now, but we can usually source one within a day. Send the form below and we'll text you options."
            : "Double-check the 17 characters (no I, O or Q), or text the VIN to us and a specialist will look it up."}
        </PageHero>
        <div className="mx-auto max-w-7xl px-4 py-12 md:px-6">
          {[["Engines", engines], ["Transmissions", trans]].map(([label, list]) =>
            (list as typeof engines).length ? (
              <section key={label as string} className="mb-12">
                <h2 className="headline text-[2rem]">Used {label as string} that fit</h2>
                <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {(list as typeof engines).map((m) => <PartCard key={m.part.id} part={m.part} />)}
                </div>
              </section>
            ) : null,
          )}
          <NoMatch defaultVin={vin} />
        </div>
      </PageShell>
    );
  }

  // ── Words: year / make / model / code search ──
  const words = q
    .toLowerCase()
    .replace(/[^a-z0-9.\- ]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w));
  const type = typeFrom(q);
  const where: Prisma.PartWhereInput = {
    status: "available",
    ...(type ? { partType: type } : {}),
    AND: words.map((w) =>
      /^(19|20)\d{2}$/.test(w)
        ? { year: parseInt(w, 10) }
        : {
            OR: [
              { make: { contains: w, mode: "insensitive" } },
              { model: { contains: w, mode: "insensitive" } },
              { spec: { contains: w, mode: "insensitive" } },
              { title: { contains: w, mode: "insensitive" } },
              { stockNo: { equals: w.toUpperCase() } },
            ],
          },
    ),
  };
  const [total, parts] = words.length
    ? await Promise.all([
        db.part.count({ where }),
        listPricedFirst({ where, orderBy: [{ year: "desc" }, { price: "asc" }], skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
      ])
    : [0, []];
  const pages = Math.ceil(total / PER_PAGE);

  return (
    <PageShell>
      <TrackData type="search" meta={{ q, total }} />
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Search", href: "#" }]} eyebrow="Search results" title={q ? <>“{q}”</> : "Search our inventory"}>
        {q ? `${total.toLocaleString("en-US")} matching unit${total === 1 ? "" : "s"} in stock.` : "Search by VIN, year, make, model or engine code."}
      </PageHero>
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:px-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          {parts.length ? (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {parts.map((p) => <PartCard key={p.id} part={p} />)}
              </div>
              {pages > 1 && (
                <nav className="mt-10 flex flex-wrap items-center justify-center gap-2" aria-label="Pages">
                  {page > 1 && <Link className="btn-ghost !h-10" href={`/search?${new URLSearchParams({ q, page: String(page - 1) })}`}>← Previous</Link>}
                  <span className="px-3 text-sm text-steel">Page {page} of {pages}</span>
                  {page < pages && <Link className="btn-ghost !h-10" href={`/search?${new URLSearchParams({ q, page: String(page + 1) })}`}>Next →</Link>}
                </nav>
              )}
            </>
          ) : (
            <NoMatch />
          )}
        </div>
        <aside className="space-y-5">
          <FitFinder />
        </aside>
      </div>
    </PageShell>
  );
}

function NoMatch({ defaultVin = "" }: { defaultVin?: string }) {
  return (
    <div className="grid gap-6 rounded-2xl border border-line bg-white p-6 shadow-card md:grid-cols-[1fr_1.1fr] md:p-8">
      <div>
        <div className="eyebrow">Can&apos;t see it listed?</div>
        <h2 className="headline mt-2 text-[2rem] leading-[1]">We can usually source it within a day</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-steel">
          Only part of our network&apos;s inventory is listed online. Send your VIN and a specialist texts you matching units with mileage, warranty and a delivered price.
        </p>
        <a href={smsWithBody(`Hi, I need a part. My VIN is: ${defaultVin}`)} className="btn-gold mt-5"><ChatIcon /> Text {BUSINESS.smsDisplay}</a>
      </div>
      <QuoteForm defaultVin={defaultVin} placement="search-no-match" />
    </div>
  );
}
