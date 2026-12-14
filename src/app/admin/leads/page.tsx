import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatPhone } from "@/lib/phone";
import { STATUS_STYLE, usd } from "@/lib/admin-ui";
import { LEAD_STATUSES, RANGES, VIEWS, isRange, isView, rangeStart, sourceOf, staffNames, vehicleOf, viewWhere } from "@/lib/leads";
import { normalizeRef } from "@/lib/refs";
import { AdminNav } from "../admin-nav";

export const dynamic = "force-dynamic";
export const metadata = { title: "Leads", robots: { index: false, follow: false } };

type Search = { view?: string; status?: string; assigned?: string; range?: string; q?: string; source?: string; part?: string };

const ago = (d: Date) => {
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
};
const nyDay = (x: Date) => Math.floor(new Date(x.toLocaleDateString("en-US", { timeZone: "America/New_York" })).getTime() / 86400000);
const due = (d: Date) => {
  const days = nyDay(d) - nyDay(new Date());
  if (days < 0) return { text: `${-days}d overdue`, cls: "font-semibold text-bad" };
  if (days === 0) return { text: "Today", cls: "font-semibold text-gold-dark" };
  return { text: d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" }), cls: "text-ink/80" };
};

export default async function Leads({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin();
  const sp = await searchParams;
  const view = isView(sp.view) ? sp.view : undefined;
  const range = isRange(sp.range) ? sp.range : undefined;
  const and: Prisma.LeadWhereInput[] = [viewWhere(view)];
  if (sp.status && (LEAD_STATUSES as readonly string[]).includes(sp.status)) and.push({ status: sp.status });
  if (sp.assigned === "none") and.push({ assignedTo: null });
  else if (sp.assigned) and.push({ assignedTo: sp.assigned });
  if (sp.part === "none") and.push({ partType: null });
  else if (sp.part) and.push({ partType: { equals: sp.part, mode: "insensitive" } });
  if (range) {
    const since = rangeStart(range);
    if (since) and.push(view === "won" || view === "lost" ? { closedAt: { gte: since } } : { createdAt: { gte: since } });
  }
  if (sp.q?.trim()) {
    const q = sp.q.trim();
    const digits = q.replace(/\D/g, "");
    const i = "insensitive" as const;
    and.push({
      OR: [
        { ref: { contains: q.toUpperCase().replace(/\s+/g, "") } },
        { stockNo: { contains: normalizeRef(q).toUpperCase() } },
        { vin: { contains: q.toUpperCase() } },
        { name: { contains: q, mode: i } },
        ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : []),
        { vehicle: { contains: q, mode: i } },
        { notes: { contains: q, mode: i } },
      ],
    });
  }
  const [rows, unmatched, staff] = await Promise.all([
    db.lead.findMany({
      where: { AND: and },
      orderBy: view === "follow-up" ? [{ followUpAt: "asc" }] : [{ createdAt: "desc" }],
      take: 500,
      include: { conversation: { select: { unread: true, messages: { where: { direction: { in: ["in", "out"] } }, orderBy: { createdAt: "desc" }, take: 1 } } } },
    }),
    db.conversation.count({ where: { unread: true, leads: { none: {} } } }),
    staffNames(),
  ]);
  const leads = sp.source ? rows.filter((l) => sourceOf(l.source, l.gclid) === sp.source) : rows;
  const qs = (over: Partial<Search>) => {
    const p = new URLSearchParams();
    Object.entries({ ...sp, ...over }).forEach(([k, v]) => v && p.set(k, v));
    const s = p.toString();
    return `/admin/leads${s ? `?${s}` : ""}`;
  };
  const title = view ? VIEWS[view].label : sp.status ? `${sp.status[0].toUpperCase()}${sp.status.slice(1)} leads` : "All leads";
  const pill = (on: boolean) => `rounded-full border px-3 py-1.5 ${on ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink"}`;
  const filterLink = (on: boolean) => (on ? "font-semibold text-ink underline underline-offset-4" : "text-gold-dark hover:underline");

  return (
    <div className="min-h-screen bg-paper">
      <AdminNav active="leads" />
      <div className="mx-auto max-w-[1400px] px-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl uppercase">{title}</h1>
            <p className="text-sm text-steel">
              {view ? `${VIEWS[view].hint} · ` : ""}
              {leads.length} lead{leads.length === 1 ? "" : "s"}
              {range ? ` · ${RANGES[range].label}` : ""}
              {sp.assigned ? ` · ${sp.assigned === "none" ? "unassigned" : sp.assigned}` : ""}
              {sp.source ? ` · ${sp.source}` : ""}
              {sp.part ? ` · ${sp.part === "none" ? "part not specified" : sp.part}` : ""}
              {sp.q ? ` · "${sp.q}"` : ""}
            </p>
          </div>
          <form className="flex gap-2" action="/admin/leads">
            {Object.entries(sp).filter(([k, v]) => k !== "q" && v).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <input name="q" defaultValue={sp.q} placeholder="Stock No., lead ref, VIN, name, phone, vehicle" className="field !w-72 !py-2" />
            <button className="btn-dark !py-2">Search</button>
          </form>
        </div>
        {unmatched > 0 && (
          <p className="mt-4 rounded-lg bg-gold/15 px-4 py-2 text-sm">
            {unmatched} unread text conversation{unmatched === 1 ? "" : "s"} from numbers without a web lead. See the <Link className="font-semibold underline" href="/admin/inbox">Inbox</Link>.
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-1.5 text-sm">
          <Link href="/admin/leads" className={pill(!view && !sp.status)}>All</Link>
          {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((v) => (
            <Link key={v} href={qs({ view: v, status: undefined })} className={pill(view === v)}>{VIEWS[v].label}</Link>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="text-steel">Status:</span>
          {[["", "Any"], ...LEAD_STATUSES.map((s) => [s, s])].map(([v, l]) => (
            <Link key={v} href={qs({ status: v || undefined })} className={`capitalize ${filterLink((sp.status ?? "") === v)}`}>{l}</Link>
          ))}
          <span className="ml-4 text-steel">Assigned:</span>
          {[["", "Anyone"], ["none", "Unassigned"], ...staff.map((s) => [s, s])].map(([v, l]) => (
            <Link key={v} href={qs({ assigned: v || undefined })} className={filterLink((sp.assigned ?? "") === v)}>{l}</Link>
          ))}
          <span className="ml-4 text-steel">Part:</span>
          {[["", "Any"], ["engine", "Engine"], ["transmission", "Transmission"]].map(([v, l]) => (
            <Link key={v} href={qs({ part: v || undefined })} className={filterLink((sp.part ?? "") === v)}>{l}</Link>
          ))}
          <span className="ml-4 text-steel">Received:</span>
          {[["", "Any time"], ...Object.entries(RANGES).filter(([k]) => k !== "all").map(([k, r]) => [k, r.label])].map(([v, l]) => (
            <Link key={v} href={qs({ range: v || undefined })} className={filterLink((sp.range ?? "") === v)}>{l}</Link>
          ))}
          {sp.source && <Link href={qs({ source: undefined })} className="ml-4 text-gold-dark hover:underline">Clear source ✕</Link>}
        </div>

        <div className="mt-5 overflow-x-auto rounded-lg border border-line bg-white">
          <table className="w-full min-w-[1180px] text-left text-sm">
            <thead className="border-b border-line bg-paper text-xs uppercase tracking-wider text-steel">
              <tr>
                <th className="px-4 py-3">Lead ref</th><th className="px-4 py-3">Stock No.</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Vehicle / part</th><th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Assigned</th><th className="px-4 py-3">Follow-up</th><th className="px-4 py-3">Last message</th><th className="px-4 py-3">Source</th><th className="px-4 py-3">Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {leads.map((l) => {
                const last = l.conversation?.messages[0];
                const f = l.followUpAt ? due(l.followUpAt) : null;
                return (
                  <tr key={l.id} className="hover:bg-paper">
                    <td className="whitespace-nowrap px-4 py-3"><Link href={`/admin/leads/${l.id}`} className="font-mono font-semibold text-gold-dark hover:underline">{l.ref}</Link></td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{l.stockNo ? <a href={`/ref?q=${encodeURIComponent(l.stockNo)}`} target="_blank" className="hover:underline">{l.stockNo}</a> : <span className="text-steel">—</span>}</td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/leads/${l.id}`} className="font-medium hover:underline">{l.name || "—"}</Link>
                      <span className="block text-xs text-steel">{formatPhone(l.phone)}{l.smsConsent ? " · SMS ok" : ""}</span>
                    </td>
                    <td className="px-4 py-3">{vehicleOf(l) || "—"}<span className="block text-xs text-steel">{l.partType ?? "part"}{l.vin ? ` · ${l.vin}` : ""}</span></td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${STATUS_STYLE[l.status] ?? ""}`}>{l.status}</span>
                      {l.status === "won" && l.saleCents ? <span className="mt-1 block text-xs text-ok">{usd(l.saleCents)}</span> : null}
                    </td>
                    <td className="px-4 py-3">{l.assignedTo ?? <span className="text-gold-dark">Unassigned</span>}</td>
                    <td className="px-4 py-3">{f ? <span className={f.cls}>{f.text}</span> : <span className="text-steel">—</span>}</td>
                    <td className="max-w-[240px] px-4 py-3 text-xs text-ink/80">
                      {last ? (
                        <>
                          <span className={last.direction === "in" ? "font-semibold text-ink" : "text-steel"}>{last.direction === "in" ? "Customer: " : last.author === "auto" ? "Auto: " : "Us: "}</span>
                          <span className="line-clamp-2">{last.body}</span>
                          {l.conversation?.unread && <span className="mt-1 inline-block rounded bg-gold px-1.5 text-[10px] font-semibold uppercase text-ink">Unread</span>}
                        </>
                      ) : l.firstReplyAt ? <span className="text-steel">Called</span> : <span className="text-bad">No reply yet</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink/80">{sourceOf(l.source, l.gclid)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-steel">{ago(l.createdAt)}</td>
                  </tr>
                );
              })}
              {!leads.length && <tr><td colSpan={10} className="px-4 py-16 text-center text-steel">No leads match these filters.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
