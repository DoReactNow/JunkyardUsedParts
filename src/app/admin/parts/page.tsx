import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { money } from "@/lib/inventory";
import { AdminNav } from "../admin-nav";
import { CsvUpload, StatusSelect } from "./parts-client";
import { updatePrice } from "../actions";
import { currentPrices, findRef, looksLikeRef, normalizeRef } from "@/lib/refs";
import { isLeadRef } from "@/lib/leads";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // the yearly sales-sheet upload runs here
export const metadata = { title: "Inventory", robots: { index: false } };

export default async function PartsAdmin({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  await requireAdmin();
  const { q = "", status = "available" } = await searchParams;
  // A reference number ("JU-1A2B3C", "jg1001", "JU-1A2B3C-2") finds that part in any status.
  const isRef = looksLikeRef(q);
  const words = isRef ? [normalizeRef(q).replace(/^(JU-[0-9A-Z]{3,8})-[0-9]$/, "$1")] : q.trim().split(/\s+/).filter(Boolean);
  const [parts, found] = await Promise.all([
    db.part.findMany({
      where: {
        ...(status !== "all" && !isRef ? { status } : {}),
        AND: words.map((w) => ({
          OR: [{ make: { contains: w, mode: "insensitive" as const } }, { model: { contains: w, mode: "insensitive" as const } }, { partType: { contains: w, mode: "insensitive" as const } }, { stockNo: { contains: w, mode: "insensitive" as const } }, { spec: { contains: w, mode: "insensitive" as const } }, ...(Number(w) ? [{ year: Number(w) }] : [])],
        })),
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 200,
    }),
    isRef ? findRef(q) : null,
  ]);
  const lead = isRef && isLeadRef(normalizeRef(q)) ? await db.lead.findUnique({ where: { ref: normalizeRef(q) }, select: { id: true, ref: true, name: true } }) : null;
  const now = found ? await currentPrices(found) : null;
  const counts = await db.part.groupBy({ by: ["status"], _count: true });

  return (
    <div className="min-h-screen bg-paper">
      <AdminNav active="parts" />
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="grid gap-4 md:grid-cols-[1fr_380px]">
          <div>
            <h1 className="font-display text-3xl uppercase">Inventory</h1>
            <p className="text-sm text-steel">
              {counts.map((c) => `${c._count} ${c.status}`).join(" · ") || "No parts yet"}
            </p>
            <form className="mt-4 flex gap-2">
              <input name="q" defaultValue={q} className="field" placeholder="Search: 2014 F150 engine, JU-1001…" />
              <select name="status" defaultValue={status} className="field !w-36">
                <option value="available">Available</option>
                <option value="reserved">Reserved</option>
                <option value="sold">Sold</option>
                <option value="all">All</option>
              </select>
              <button className="btn-dark !py-2">Search</button>
            </form>
          </div>
          <div className="rounded-lg border border-line bg-white p-4">
            <h2 className="font-semibold">Import spreadsheet (.xlsx or .csv)</h2>
            <p className="mb-3 text-xs text-steel">
              Upload your yearly <b>sales sheet</b> as is (Car / Truck, Part, Specification, Total Sales Amount, Vendor
              Price): prices and miles are set automatically and vendor prices are never shown. Or use the{" "}
              <a href="/parts-template.csv" className="underline">inventory template</a>. Re-uploading updates existing listings.
            </p>
            <CsvUpload />
          </div>
        </div>

        {lead ? (
          <div className="mt-6 rounded-lg border border-gold/50 bg-white p-4 text-sm">
            <b className="font-mono">{lead.ref}</b> is a lead reference ({lead.name}), not a part.{" "}
            <Link href={`/admin/leads/${lead.id}`} className="font-semibold text-gold-dark hover:underline">Open the lead →</Link>
          </div>
        ) : (
          isRef && <RefPanel ref_={normalizeRef(q)} found={found} now={now} />
        )}

        <div className="mt-6 overflow-x-auto rounded-lg border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="bg-paper text-left text-xs uppercase text-steel">
              <tr>
                <th className="px-3 py-2">Stock</th>
                <th className="px-3 py-2">Part</th>
                <th className="px-3 py-2">Miles</th>
                <th className="px-3 py-2">Price</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {parts.map((p) => (
                <tr key={p.id} className="border-t border-line">
                  <td className="px-3 py-2 font-mono text-xs">{p.stockNo || "—"}</td>
                  <td className="px-3 py-2">
                    <Link href={`/parts/${p.slug}`} target="_blank" className="font-semibold hover:text-gold-dark">
                      {p.year} {p.make} {p.model} {p.partType}
                    </Link>
                    <div className="text-xs text-steel">{p.spec}</div>
                    <Link href={`/admin/parts/${p.id}/photos`} className="mt-1 inline-block text-xs font-semibold text-gold-dark hover:underline">
                      {p.photos.length ? `Photos (${p.photos.length})` : "Add photos"}
                    </Link>
                  </td>
                  <td className="px-3 py-2">{p.mileage?.toLocaleString() ?? "—"}</td>
                  <td className="px-3 py-2">
                    <form action={updatePrice} className="flex items-center gap-1">
                      <input type="hidden" name="id" value={p.id} />
                      <input name="price" type="number" defaultValue={p.price} className="field !w-24 !px-2 !py-1" aria-label={`Price, now ${money(p.price)}`} />
                      <button className="text-xs text-steel hover:text-ink">Save</button>
                    </form>
                  </td>
                  <td className="px-3 py-2"><StatusSelect id={p.id} status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {parts.length === 0 && <p className="p-6 text-center text-sm text-steel">No parts match.</p>}
        </div>
      </div>
    </div>
  );
}

type Found = Awaited<ReturnType<typeof findRef>>;
type Prices = Awaited<ReturnType<typeof currentPrices>>;
const fmtDate = (d: Date) => d.toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
const priceList = (ps: { label: string; price: number; miles: number }[]) =>
  ps.length ? ps.map((p) => `${money(p.price)}${p.miles ? ` (${Math.round(p.miles / 1000)}K mi)` : ""}`).join(" · ") : "No price shown (quote by text)";

/** What a reference number shows now, and every set of prices it has shown a customer. */
function RefPanel({ ref_, found, now }: { ref_: string; found: Found; now: Prices }) {
  if (!found)
    return (
      <div className="mt-6 rounded-lg border border-line bg-white p-4 text-sm">
        No part or page has shown <b className="font-mono">{ref_}</b>. Prices shown are recorded from Nov 17, 2026 on, so an older
        reference may not be here.
      </div>
    );
  return (
    <div className="mt-6 rounded-lg border border-gold/50 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">
          Ref <span className="font-mono">{found.ref}</span>
          {found.part && <span className="ml-2 text-xs font-normal text-steel">listing · {found.part.status}</span>}
          {!found.part && <span className="ml-2 text-xs font-normal text-steel">priced options page</span>}
        </h2>
        <Link href={found.path} target="_blank" className="font-semibold text-gold-dark hover:underline">
          Open the page the customer sees →
        </Link>
      </div>
      <p className="mt-2">
        <span className="text-steel">Showing now:</span> <b>{now ? priceList(now) : found.part?.status !== "available" ? "Sold (no price shown)" : "No price"}</b>
      </p>
      {found.views.length > 0 ? (
        <table className="mt-3 w-full text-left text-xs">
          <thead className="text-steel">
            <tr><th className="py-1 pr-3">Prices shown</th><th className="py-1 pr-3">First shown (ET)</th><th className="py-1 pr-3">Last shown (ET)</th><th className="py-1">Views</th></tr>
          </thead>
          <tbody>
            {found.views.map((v) => (
              <tr key={v.id} className="border-t border-line">
                <td className="py-1.5 pr-3 font-medium">{priceList(v.prices)}</td>
                <td className="py-1.5 pr-3">{fmtDate(v.firstSeen)}</td>
                <td className="py-1.5 pr-3">{fmtDate(v.lastSeen)}</td>
                <td className="py-1.5">{v.views}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mt-2 text-xs text-steel">No views recorded yet (recording started Nov 17, 2026).</p>
      )}
    </div>
  );
}
