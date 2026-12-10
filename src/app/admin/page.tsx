import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatPhone } from "@/lib/phone";
import { RANGES, dashboardStats, isRange, vehicleOf, viewWhere, type RangeKey } from "@/lib/leads";
import { liveStrip } from "@/lib/site-events";
import { STATUS_BAR, usd } from "@/lib/admin-ui";
import { AdminNav } from "./admin-nav";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard", robots: { index: false, follow: false } };

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
const mins = (m: number | null) => (m == null ? "—" : m < 60 ? `${Math.round(m)} min` : m < 1440 ? `${(m / 60).toFixed(1)} h` : `${(m / 1440).toFixed(1)} d`);

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ range?: string; c?: string }> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  // Links in older staff alerts point at /admin?c=… (the Inbox used to live here).
  if (sp.c) redirect(`/admin/inbox?c=${encodeURIComponent(sp.c)}`);
  const range: RangeKey = isRange(sp.range) ? sp.range : "30d";
  const [s, followList, replyList, myOpen, live] = await Promise.all([
    dashboardStats(range),
    db.lead.findMany({ where: viewWhere("follow-up"), orderBy: { followUpAt: "asc" }, take: 8 }),
    db.lead.findMany({ where: viewWhere("needs-reply"), orderBy: { createdAt: "asc" }, take: 8 }),
    me ? db.lead.count({ where: { ...viewWhere("open"), assignedTo: me } }) : Promise.resolve(0),
    liveStrip(),
  ]);
  const L = (q: string) => `/admin/leads?${q}`;
  const r = range === "all" ? "" : `&range=${range}`;

  const queues = [
    { label: "Needs first reply", value: s.needsReply, href: L("view=needs-reply"), tone: s.needsReply ? "danger" : "ok", hint: "New leads nobody has texted or called" },
    { label: "Unread texts", value: s.unreadTexts, href: "/admin/inbox", tone: s.unreadTexts ? "warn" : "ok", hint: "Customer texts not opened in the Inbox" },
    { label: "Follow-ups due", value: s.followUps, href: L("view=follow-up"), tone: s.followUps ? "warn" : "ok", hint: "Due today or overdue" },
    { label: "Unassigned", value: s.unassigned, href: L("view=unassigned"), tone: s.unassigned ? "warn" : "ok", hint: "Open leads without an owner" },
    { label: "Quoted, waiting", value: s.quoted, href: L("view=quoted"), tone: "neutral", hint: "Options sent, chase a decision" },
  ];
  const kpis = [
    { label: "Leads received", value: String(s.total), href: L(`range=${range}`), sub: RANGES[range].label },
    { label: "Won", value: String(s.won), href: L(`view=won${r}`), sub: `${s.lost} lost in period` },
    { label: "Conversion", value: pct(s.conversion), href: L(`view=won${r}`), sub: `${s.wonFromRange} of ${s.total} leads from this period won` },
    { label: "Revenue (won)", value: usd(s.revenue), href: L(`view=won${r}`), sub: s.won ? `avg ${usd(s.revenue / s.won)} per sale` : "Enter sale amounts on won leads" },
    { label: "Median first reply", value: mins(s.medianReply), href: L("view=needs-reply"), sub: "From request to first text or call" },
  ];
  const max = Math.max(1, ...s.perDay.map((d) => d.leads));
  const toneCls: Record<string, string> = { danger: "border-bad/30 bg-bad/5", warn: "border-gold/50 bg-gold/10", ok: "border-line bg-white", neutral: "border-line bg-white" };

  return (
    <div className="min-h-screen bg-paper">
      <AdminNav active="dashboard" />
      <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl uppercase">Dashboard</h1>
            <p className="text-sm text-steel">
              {me ? `Signed in as ${me} · ` : ""}
              {s.openTotal} open lead{s.openTotal === 1 ? "" : "s"}
              {me ? ` · ${myOpen} assigned to you` : ""}
            </p>
          </div>
          <nav className="flex flex-wrap gap-1.5 text-sm">
            {(Object.keys(RANGES) as RangeKey[]).map((k) => (
              <Link key={k} href={`/admin?range=${k}`} className={`rounded-full border px-3 py-1.5 ${range === k ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink"}`}>
                {RANGES[k].label}
              </Link>
            ))}
          </nav>
        </div>

        {/* live now */}
        <Link href="/admin/live" className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border border-ink bg-ink px-5 py-3 text-sm text-white hover:bg-ink-3">
          <span className="flex items-center gap-2 font-semibold uppercase tracking-wide text-gold">
            <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-ok opacity-60" /><span className="relative inline-flex size-2.5 rounded-full bg-ok" /></span>
            Live now
          </span>
          <span><b className="text-lg">{live.now}</b> visitor{live.now === 1 ? "" : "s"} on the site</span>
          <span><b className="text-lg">{live.lastHour}</b> event{live.lastHour === 1 ? "" : "s"} in the last hour</span>
          <span><b className="text-lg">{live.leadsToday}</b> lead{live.leadsToday === 1 ? "" : "s"} today</span>
          <span className="ml-auto text-white/60">Open live activity →</span>
        </Link>

        {/* work queues */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {queues.map((q) => (
            <Link key={q.label} href={q.href} className={`group rounded-lg border p-5 transition hover:-translate-y-0.5 hover:shadow-md ${toneCls[q.tone]}`}>
              <div className="flex items-center justify-between text-sm font-semibold">
                {q.label}
                <span className="opacity-40 group-hover:opacity-100">↗</span>
              </div>
              <p className="mt-3 font-display text-4xl">{q.value}</p>
              <p className="mt-1 text-xs text-steel">{q.hint}</p>
            </Link>
          ))}
        </section>

        {/* KPIs */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {kpis.map((k) => (
            <Link key={k.label} href={k.href} className="rounded-lg border border-line bg-white p-5 hover:border-ink">
              <div className="text-xs font-semibold uppercase tracking-wider text-steel">{k.label}</div>
              <p className="mt-2 font-display text-3xl">{k.value}</p>
              <p className="mt-1 text-xs text-steel">{k.sub}</p>
            </Link>
          ))}
        </section>

        {/* chart + pipeline */}
        <section className="grid gap-4 xl:grid-cols-[2fr_1fr]">
          <div className="rounded-lg border border-line bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Leads per day</h2>
              <span className="flex items-center gap-3 text-xs text-steel">
                <span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-ink" />Leads</span>
                <span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-gold" />Won</span>
              </span>
            </div>
            <div className="mt-4 flex h-44 items-end gap-[3px]">
              {s.perDay.map((d) => (
                <div key={d.day} title={`${d.day}: ${d.leads} lead(s), ${d.won} won`} className="relative flex h-full flex-1 flex-col justify-end">
                  <span className="w-full rounded-t-sm bg-ink/85 hover:bg-ink-3" style={{ height: `${(d.leads / max) * 100}%`, minHeight: d.leads ? 3 : 0 }} />
                  {d.won > 0 && <span className="absolute bottom-0 w-full rounded-t-sm bg-gold" style={{ height: `${(d.won / max) * 100}%` }} />}
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-steel"><span>{s.perDay[0]?.day}</span><span>{s.perDay.at(-1)?.day}</span></div>
          </div>
          <div className="rounded-lg border border-line bg-white p-5">
            <h2 className="font-semibold">Pipeline ({RANGES[range].label.toLowerCase()})</h2>
            <ul className="mt-4 space-y-3">
              {s.byStatus.map((b) => (
                <li key={b.status}>
                  <Link href={L(`status=${b.status}${r}`)} className="block hover:opacity-80">
                    <div className="flex justify-between text-sm"><span className="capitalize">{b.status}</span><b>{b.count}</b></div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-sand"><div className={`h-full ${STATUS_BAR[b.status] ?? "bg-ink"}`} style={{ width: `${s.total ? (b.count / s.total) * 100 : 0}%` }} /></div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* action lists */}
        <section className="grid gap-4 xl:grid-cols-2">
          <ActionList
            title="Reply to these first"
            empty="Everyone has been contacted."
            href={L("view=needs-reply")}
            rows={replyList.map((l) => ({ id: l.id, ref: l.ref, who: l.name || formatPhone(l.phone), what: `${vehicleOf(l) || "vehicle"} ${l.partType ?? ""}`, when: waited(l.createdAt), hot: olderThan(l.createdAt, 15) }))}
          />
          <ActionList
            title="Follow up today"
            empty="No follow-ups due."
            href={L("view=follow-up")}
            rows={followList.map((l) => ({
              id: l.id,
              ref: l.ref,
              who: `${l.name || formatPhone(l.phone)}${l.assignedTo ? ` · ${l.assignedTo}` : ""}`,
              what: `${vehicleOf(l) || "vehicle"} ${l.partType ?? ""} · ${l.status}`,
              when: l.followUpAt!.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" }),
              hot: olderThan(l.followUpAt!, 1440),
            }))}
          />
        </section>

        {/* breakdowns */}
        <section className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
          <Breakdown title="Lead source" rows={s.bySource} link={(n) => L(`source=${encodeURIComponent(n)}${r}`)} />
          <Breakdown title="Salesperson" rows={s.byAssignee} link={(n) => L(`assigned=${n === "Unassigned" ? "none" : encodeURIComponent(n)}${r}`)} />
          <Breakdown title="Part type" rows={s.byPart} link={(n) => L(`part=${n === "Not specified" ? "none" : encodeURIComponent(n.toLowerCase())}${r}`)} />
          <Breakdown title="Top makes" rows={s.byMake} link={(n) => L(`q=${encodeURIComponent(n)}${r}`)} />
        </section>
      </div>
    </div>
  );
}

function olderThan(d: Date, minutes: number) {
  return Date.now() - d.getTime() > minutes * 60000;
}

function waited(d: Date) {
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  return m < 60 ? `waiting ${m} min` : m < 1440 ? `waiting ${Math.round(m / 60)} h` : `waiting ${Math.round(m / 1440)} d`;
}

function ActionList({ title, rows, empty, href }: { title: string; empty: string; href: string; rows: { id: string; ref: string; who: string; what: string; when: string; hot: boolean }[] }) {
  return (
    <div className="rounded-lg border border-line bg-white">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <h2 className="font-semibold">{title}</h2>
        <Link href={href} className="text-sm font-semibold text-gold-dark hover:underline">View all</Link>
      </div>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/admin/leads/${r.id}`} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-paper">
              <span className="min-w-0">
                <span className="font-mono text-xs font-semibold text-gold-dark">{r.ref}</span> <b className="font-medium">{r.who}</b>
                <span className="block truncate text-xs text-steel">{r.what}</span>
              </span>
              <span className={`shrink-0 text-xs ${r.hot ? "font-semibold text-bad" : "text-steel"}`}>{r.when}</span>
            </Link>
          </li>
        ))}
        {!rows.length && <li className="px-5 py-8 text-center text-sm text-steel">{empty}</li>}
      </ul>
    </div>
  );
}

function Breakdown({ title, rows, link }: { title: string; rows: { name: string; total: number; won: number }[]; link: (name: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <div className="rounded-lg border border-line bg-white p-5">
      <h2 className="font-semibold">{title}</h2>
      <ul className="mt-3 space-y-2.5">
        {rows.slice(0, 8).map((r) => (
          <li key={r.name}>
            <Link href={link(r.name)} className="block hover:opacity-80">
              <div className="flex justify-between gap-2 text-sm">
                <span className="truncate">{r.name}</span>
                <span className="shrink-0 text-steel"><b className="text-ink">{r.total}</b>{r.won ? ` · ${r.won} won` : ""}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sand"><div className="h-full bg-gold" style={{ width: `${(r.total / max) * 100}%` }} /></div>
            </Link>
          </li>
        ))}
        {!rows.length && <li className="text-sm text-steel">No data yet.</li>}
      </ul>
    </div>
  );
}
