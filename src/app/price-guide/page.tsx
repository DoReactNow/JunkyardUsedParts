import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { CATALOG_TTL, cached } from "@/lib/memo";
import { money } from "@/lib/inventory";
import { BUSINESS, siteUrl } from "@/lib/business";
import { codeName, codePath, codesFor } from "@/lib/codes";
import { PageHero, PageShell } from "@/components/site-chrome";

export const dynamic = "force-dynamic"; // reads the database; nothing to prerender at build time
export const metadata: Metadata = {
  title: "Used Engine & Transmission Price Guide",
  description: "What used engines and transmissions cost, from our live inventory: price ranges by make and by engine or transmission code, updated hourly.",
  alternates: { canonical: "/price-guide" },
};

type Row = { make: string; partType: string; count: number; low: number; typical: number; high: number; miles: number | null };

export default async function PriceGuide() {
  const [{ rows, at }, eng, trans] = await Promise.all([
    cached("price-guide", CATALOG_TTL, async () => ({
      at: new Date(),
      rows: await db.$queryRaw<Row[]>`
        SELECT "make", "partType", count(*)::int AS "count", min("price")::int AS "low", max("price")::int AS "high",
               percentile_cont(0.5) WITHIN GROUP (ORDER BY "price")::int AS "typical",
               percentile_cont(0.5) WITHIN GROUP (ORDER BY "mileage")::int AS "miles"
        FROM "Part" WHERE "status" = 'available' AND "price" > 0 GROUP BY 1, 2`,
    })),
    codesFor("used-engines"),
    codesFor("used-transmissions"),
  ]);
  const table = (type: string) =>
    rows.filter((r) => r.partType === type && r.count >= 10).sort((a, b) => b.count - a.count);
  const asOf = at.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });
  // One sentence an answer can quote: the most-listed makes and their typical price.
  const summary = (type: string) => {
    const top = table(type).slice(0, 3);
    return top.length ? `Used ${type.toLowerCase()}s typically cost ${top.map((r) => `${money(r.typical)} for ${r.make}`).join(", ")}, our most-listed makes.` : "";
  };
  const table2 = (type: string) => (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full min-w-[620px] text-[14.5px]">
        <thead className="bg-sand text-left text-[12px] uppercase tracking-wider text-steel">
          <tr><th className="px-4 py-3">Make</th><th className="px-4 py-3">Priced listings</th><th className="px-4 py-3">Lowest</th><th className="px-4 py-3">Typical</th><th className="px-4 py-3">Highest</th><th className="px-4 py-3">Typical miles</th></tr>
        </thead>
        <tbody className="divide-y divide-line">
          {table(type).map((r) => (
            <tr key={r.make}>
              <td className="px-4 py-2.5 font-semibold">{r.make}</td>
              <td className="px-4 py-2.5 tabular-nums">{r.count.toLocaleString("en-US")}</td>
              <td className="px-4 py-2.5 tabular-nums">{money(r.low)}</td>
              <td className="px-4 py-2.5 tabular-nums">{money(r.typical)}</td>
              <td className="px-4 py-2.5 tabular-nums">{money(r.high)}</td>
              <td className="px-4 py-2.5 tabular-nums">{r.miles ? r.miles.toLocaleString("en-US") : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  // The price tables as a Dataset, so search and AI tools can cite where the numbers come from and when.
  const base = siteUrl();
  const datasetLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Used engine and transmission asking prices by make",
    description:
      `Lowest, typical (median) and highest asking prices and typical donor mileage for used engines and transmissions, by vehicle make, ` +
      `from the priced listings on ${BUSINESS.name}. Recomputed hourly; makes with fewer than 10 priced listings are left out.`,
    url: `${base}/price-guide`,
    creator: { "@id": `${base}/#business` },
    publisher: { "@id": `${base}/#business` },
    dateModified: at.toISOString(),
    isAccessibleForFree: true,
    spatialCoverage: { "@type": "Place", name: "United States" },
    measurementTechnique: "Median, minimum and maximum of current asking prices on listings that show a price",
    variableMeasured: ["Priced listings", "Lowest asking price (USD)", "Typical (median) asking price (USD)", "Highest asking price (USD)", "Typical donor mileage"],
  };
  return (
    <PageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datasetLd) }} />
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Price guide", href: "#" }]} eyebrow="Live data · updated hourly" title="Used Engine & Transmission Price Guide">
        Asking prices from our current listings. Every price includes a {BUSINESS.warrantyAdj} warranty and free freight to a repair shop in the {BUSINESS.freeDeliveryArea}. Labor isn&apos;t included, and the hours vary a lot by vehicle, so ask your shop for an install quote.
      </PageHero>
      <div className="mx-auto max-w-6xl space-y-14 px-4 py-14 md:px-6">
        <section className="prose-jg max-w-3xl">
          <h2>How much does a used engine or transmission cost?</h2>
          <p>{summary("Engine")} {summary("Transmission")}</p>
          <p>
            <b>How we work these out:</b> as of {asOf}, from listings that show a price. “Typical” is the median: half the listings cost less
            and half cost more. Listings marked “Call for price” are left out, so these counts are lower than on the make pages. Makes with
            fewer than 10 priced listings aren&apos;t shown.
          </p>
        </section>
        <section><h2 className="headline text-[2.2rem]">Used engine prices by make</h2><div className="mt-5">{table2("Engine")}</div></section>
        <section><h2 className="headline text-[2.2rem]">Used transmission prices by make</h2><div className="mt-5">{table2("Transmission")}</div></section>
        <section>
          <h2 className="headline text-[2.2rem]">Prices by engine and transmission code</h2>
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {[...eng.slice(0, 18).map((c) => ({ ...c, kind: "used-engines" as const })), ...trans.slice(0, 12).map((c) => ({ ...c, kind: "used-transmissions" as const }))].map((c) => (
              <Link key={c.kind + c.code} href={codePath(c.kind, c.code)} className="flex items-center justify-between rounded-xl border border-line bg-white px-4 py-3 hover:border-gold">
                <span className="font-semibold">{codeName(c.kind, c.code, c.size)}</span>
                <span className="text-[13px] text-steel">{c.from ? `${money(c.from)} – ${money(c.to)}` : "Call"}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </PageShell>
  );
}
