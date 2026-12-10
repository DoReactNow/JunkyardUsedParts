import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { liveSnapshot } from "@/lib/site-events";
import { AdminNav } from "../admin-nav";
import { AutoRefresh } from "../inbox-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Live", robots: { index: false, follow: false } };

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
const clock = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit", timeZone: "America/New_York" });
const ago = (d: Date) => {
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 60) return `${Math.max(0, s)}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
};

const ICON: Record<string, string> = {
  lead: "★", page_view: "·", part_view: "◆", search: "⌕", vin_lookup: "#", quote_start: "✎", checkout_start: "$", call_click: "☎", text_click: "✉", email_click: "@",
};

export default async function LivePage() {
  await requireAdmin();
  const s = await liveSnapshot();

  return (
    <div className="min-h-screen bg-paper">
      <AdminNav active="live" />
      <AutoRefresh ms={10000} />
      <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl uppercase">Live website activity</h1>
            <p className="text-sm text-steel">Updates every 10 seconds · times are Eastern · no IP addresses or personal details are stored</p>
          </div>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-lg border border-ink bg-ink p-5 text-white">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gold">
              <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-ok opacity-60" /><span className="relative inline-flex size-2.5 rounded-full bg-ok" /></span>
              On the site now
            </div>
            <p className="mt-2 font-display text-4xl">{s.now}</p>
            <p className="mt-1 text-xs text-white/60">Visitors active in the last 5 minutes</p>
          </div>
          <div className="rounded-lg border border-line bg-white p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-steel">Visitors today</div>
            <p className="mt-2 font-display text-4xl">{s.visitsToday}</p>
            <p className="mt-1 text-xs text-steel">Since midnight</p>
          </div>
          <Link href="/admin/leads?range=today" className="rounded-lg border border-line bg-white p-5 hover:border-ink">
            <div className="text-xs font-semibold uppercase tracking-wider text-steel">Leads today</div>
            <p className="mt-2 font-display text-4xl">{s.funnel[3].value}</p>
            <p className="mt-1 text-xs text-steel">Open today&apos;s leads →</p>
          </Link>
          <div className="rounded-lg border border-line bg-white p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-steel">Visitor → lead today</div>
            <p className="mt-2 font-display text-4xl">{s.visitsToday ? `${Math.round((s.funnel[3].value / s.visitsToday) * 1000) / 10}%` : "—"}</p>
            <p className="mt-1 text-xs text-steel">Leads per visitor</p>
          </div>
        </section>

        {/* funnel */}
        <section className="rounded-lg border border-line bg-white p-5">
          <h2 className="font-semibold">Today&apos;s funnel</h2>
          <ol className="mt-4 grid gap-3 md:grid-cols-5">
            {s.funnel.map((f, i) => {
              const prev = i ? s.funnel[i - 1].value : null;
              const top = Math.max(1, s.funnel[0].value);
              const body = (
                <>
                  <div className="text-xs font-semibold uppercase tracking-wider text-steel">{f.label}</div>
                  <p className="mt-1 font-display text-3xl">{f.value}</p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-sand"><div className="h-full bg-gold" style={{ width: `${Math.min(100, (f.value / top) * 100)}%` }} /></div>
                  <p className="mt-1 text-xs text-steel">{prev === null ? "Distinct visitors" : prev ? `${Math.round((f.value / prev) * 1000) / 10}% of previous step` : "—"}</p>
                </>
              );
              return (
                <li key={f.label} className="rounded-md border border-line p-3">
                  {f.href ? <Link href={f.href} className="block hover:opacity-80">{body}</Link> : body}
                </li>
              );
            })}
          </ol>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1fr_380px]">
          {/* feed */}
          <div className="rounded-lg border border-line bg-white">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h2 className="font-semibold">Live feed</h2>
              <span className="text-xs text-steel">Last 50 events, with new leads</span>
            </div>
            <ul className="divide-y divide-line">
              {s.feed.map((f) => {
                const inner = (
                  <>
                    <span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${f.kind === "lead" ? "bg-gold text-ink" : f.type.endsWith("_click") ? "bg-ok/15 text-ok" : "bg-sand text-steel"}`}>{ICON[f.type] ?? "·"}</span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${f.kind === "lead" ? "font-semibold" : ""}`}>{f.text}</span>
                      {f.kind === "event" && f.type !== "page_view" && <span className="block truncate text-xs text-steel">{f.path}</span>}
                    </span>
                    <span className="shrink-0 text-right text-xs text-steel" title={`${clock(f.at)} ET`}>{ago(f.at)}</span>
                  </>
                );
                return (
                  <li key={`${f.kind}-${f.id}`} className={`${f.kind === "lead" ? "bg-gold/15" : f.fresh ? "bg-ok/5" : ""}`}>
                    {f.kind === "lead" ? (
                      <Link href={f.path} className="flex items-center gap-3 px-5 py-2.5 hover:bg-gold/25">{inner}</Link>
                    ) : (
                      <a href={f.path} target="_blank" className="flex items-center gap-3 px-5 py-2.5 hover:bg-paper">{inner}</a>
                    )}
                  </li>
                );
              })}
              {!s.feed.length && <li className="px-5 py-16 text-center text-sm text-steel">No activity yet. Visits to the public website show up here within 10 seconds.</li>}
            </ul>
          </div>

          <div className="space-y-6">
            <div className="rounded-lg border border-line bg-white">
              <div className="border-b border-line px-5 py-3"><h2 className="font-semibold">Pages being viewed now</h2></div>
              <ul className="divide-y divide-line">
                {s.pagesNow.map((p) => (
                  <li key={p.path}>
                    <a href={p.path} target="_blank" className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm hover:bg-paper">
                      <span className="min-w-0 truncate">{p.label}</span>
                      <b className="shrink-0">{p.visitors}</b>
                    </a>
                  </li>
                ))}
                {!s.pagesNow.length && <li className="px-5 py-6 text-center text-sm text-steel">Nobody on the site right now.</li>}
              </ul>
            </div>
            <div className="rounded-lg border border-line bg-white">
              <div className="border-b border-line px-5 py-3"><h2 className="font-semibold">Top viewed parts today</h2></div>
              <ul className="divide-y divide-line">
                {s.topParts.map((p) => (
                  <li key={p.ref}>
                    <a href={p.path} target="_blank" className="block px-5 py-2.5 text-sm hover:bg-paper">
                      <span className="flex justify-between gap-3"><span className="min-w-0 truncate font-medium">{p.title}</span><b className="shrink-0">{p.views}×</b></span>
                      <span className="block text-xs text-steel"><span className="font-mono">{p.ref}</span>{p.prices.length ? ` · shown ${p.prices.map(usd).join(" / ")}` : ""}</span>
                    </a>
                  </li>
                ))}
                {!s.topParts.length && <li className="px-5 py-6 text-center text-sm text-steel">No part pages viewed yet today.</li>}
              </ul>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
