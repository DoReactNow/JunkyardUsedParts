import Link from "next/link";
import { logout } from "./actions";
import { smsLive } from "@/lib/sms";
import { paymentsLive } from "@/lib/payments";
import { getSession } from "@/lib/auth";

const LINKS = [
  ["dashboard", "/admin", "Dashboard"],
  ["leads", "/admin/leads", "Leads"],
  ["inbox", "/admin/inbox", "Inbox"],
  ["parts", "/admin/parts", "Inventory"],
  ["reviews", "/admin/reviews", "Reviews"],
  ["live", "/admin/live", "Live"],
] as const;
export type AdminSection = (typeof LINKS)[number][0];

export async function AdminNav({ active }: { active: AdminSection }) {
  const ai = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  const me = (await getSession())?.name;
  const pill = (on: boolean, label: string) => (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${on ? "bg-ok/20 text-ok" : "bg-white/10 text-white/60"}`}>
      {label}: {on ? "live" : "demo"}
    </span>
  );
  return (
    <header className="flex flex-wrap items-center gap-4 bg-ink px-4 py-3 text-white">
      <span className="font-display text-xl font-bold uppercase">Junkyard <span className="text-gold">Gold</span></span>
      <nav className="flex flex-wrap gap-1 text-sm">
        {LINKS.map(([key, href, label]) => (
          <Link key={key} href={href} className={`rounded px-3 py-1.5 ${active === key ? "bg-white/15" : "hover:bg-white/10"}`}>{label}</Link>
        ))}
        <Link href="/" className="rounded px-3 py-1.5 hover:bg-white/10" target="_blank">View site ↗</Link>
      </nav>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {pill(smsLive(), "SMS")}
        {pill(ai, "AI")}
        {pill(paymentsLive(), "Payments")}
        {me && <span className="ml-2 text-sm text-white/60">{me}</span>}
        <form action={logout}><button className="ml-2 text-sm text-white/70 hover:text-white">Sign out</button></form>
      </div>
    </header>
  );
}
