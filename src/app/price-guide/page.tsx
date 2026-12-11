import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { CATALOG_TTL, cached } from "@/lib/memo";
import { money } from "@/lib/inventory";
import { BUSINESS } from "@/lib/business";
import { codeName, codePath, codesFor } from "@/lib/codes";
import { PageHero, PageShell } from "@/components/site-chrome";

export const dynamic = "force-dynamic"; // reads the database; nothing to prerender at build time
export const metadata: Metadata = {
  title: "Used Engine & Transmission Price Guide",
  description: "What used engines and transmissions cost, from our live inventory: price ranges by make and by engine or transmission code, updated hourly.",
  alternates: { canonical: "/price-guide" },
};

type Row = { make: string; partType: string; _count: number; _min: { price: number | null }; _max: { price: number | null }; _avg: { price: number | null } };

export default async function PriceGuide() {
  const [rows, eng, trans] = await Promise.all([
    cached("price-guide", CATALOG_TTL, () => db.part.groupBy({ by: ["make", "partType"], where: { status: "available", price: { gt: 0 } }, _count: true, _min: { price: true }, _max: { price: true }, _avg: { price: true } }) as unknown as Promise<Row[]>),
    codesFor("used-engines"),
    codesFor("used-transmissions"),
  ]);
  const table = (type: string) =>
    rows.filter((r) => r.partType === type && r._count >= 10).sort((a, b) => b._count - a._count);
  const table2 = (type: string) => (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full min-w-[520px] text-[14.5px]">
        <thead className="bg-sand text-left text-[12px] uppercase tracking-wider text-steel">
          <tr><th className="px-4 py-3">Make</th><th className="px-4 py-3">Units listed</th><th className="px-4 py-3">Lowest</th><th className="px-4 py-3">Typical</th><th className="px-4 py-3">Highest</th></tr>
        </thead>
        <tbody className="divide-y divide-line">
          {table(type).map((r) => (
            <tr key={r.make}>
              <td className="px-4 py-2.5 font-semibold">{r.make}</td>
              <td className="px-4 py-2.5 tabular-nums">{r._count.toLocaleString("en-US")}</td>
              <td className="px-4 py-2.5 tabular-nums">{money(r._min.price ?? 0)}</td>
              <td className="px-4 py-2.5 tabular-nums">{money(Math.round((r._avg.price ?? 0) / 10) * 10)}</td>
              <td className="px-4 py-2.5 tabular-nums">{money(r._max.price ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <PageShell>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Price guide", href: "#" }]} eyebrow="Live data · updated hourly" title="Used Engine & Transmission Price Guide">
        Real asking prices from our current inventory. Every price includes a {BUSINESS.warrantyAdj} warranty and free freight to a repair shop. Labor isn&apos;t included: budget roughly 8–15 shop hours for an engine swap and 5–10 for a transmission.
      </PageHero>
      <div className="mx-auto max-w-6xl space-y-14 px-4 py-14 md:px-6">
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
