import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatPhone } from "@/lib/phone";
import { money, priceOr } from "@/lib/inventory";
import { payLink } from "@/lib/payments";
import { STATUS_STYLE } from "@/lib/admin-ui";
import { LEAD_STATUSES, sourceOf, staffNames } from "@/lib/leads";
import { AdminNav } from "../../admin-nav";
import { AutoRefresh, Composer } from "../../inbox-client";
import { quickAction, updateLead } from "../../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lead", robots: { index: false, follow: false } };

const TIME = { hour: "numeric", minute: "2-digit", month: "short", day: "numeric", timeZone: "America/New_York" } as const;
const nyDate = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/New_York" });

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin();
  const { id } = await params;
  const lead = await db.lead.findUnique({
    where: { id },
    include: { conversation: { include: { messages: { orderBy: { createdAt: "asc" } } } } },
  });
  if (!lead) notFound();
  const convo = lead.conversation;
  const [staff, previous] = await Promise.all([
    staffNames(me),
    db.lead.count({ where: { phone: lead.phone, id: { not: id } } }),
  ]);
  // Opening the lead shows its texts, like opening the conversation in the Inbox.
  if (convo?.unread) await db.conversation.update({ where: { id: convo.id }, data: { unread: false } });
  const suggestedIds: string[] = convo?.aiDraftParts ? JSON.parse(convo.aiDraftParts) : [];
  const suggested = suggestedIds.length ? await db.part.findMany({ where: { id: { in: suggestedIds } } }) : [];
  const src = lead.source && typeof lead.source === "object" ? lead.source : {};

  return (
    <div className="min-h-screen bg-paper">
      <AdminNav active="leads" />
      <AutoRefresh ms={10000} />
      <div className="mx-auto max-w-[1400px] px-4 py-6">
        <Link href="/admin/leads" className="text-sm text-steel hover:text-ink">← All leads</Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold"><span className="text-base font-normal text-steel">Lead</span> <span className="font-mono">{lead.ref}</span></h1>
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${STATUS_STYLE[lead.status] ?? ""}`}>{lead.status}</span>
          <span className="text-sm text-steel">{lead.createdAt.toLocaleString("en-US", { timeZone: "America/New_York" })} ET</span>
          {convo && <Link href={`/admin/inbox?c=${convo.id}`} className="ml-auto text-sm font-semibold text-gold-dark hover:underline">Open in Inbox →</Link>}
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-[340px_1fr_320px]">
          {/* customer, vehicle, pipeline */}
          <div className="space-y-6">
            <section className="rounded-lg border border-line bg-white p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-steel">Customer</h2>
              <p className="mt-2 text-lg font-semibold">{lead.name || "No name"}</p>
              <a href={`tel:${lead.phone}`} className="block font-medium text-gold-dark">{formatPhone(lead.phone)}</a>
              {lead.email && <a href={`mailto:${lead.email}`} className="block text-sm text-gold-dark">{lead.email}</a>}
              <p className="mt-2 text-sm text-ink/80">Prefers: <b className="capitalize">{lead.contactPrefs}</b></p>
              <p className={`mt-2 text-xs ${convo?.optedOut ? "text-bad" : lead.smsConsent ? "text-ok" : "text-steel"}`}>
                {convo?.optedOut ? "Opted out of texts (STOP)" : lead.smsConsent ? `SMS consent ${lead.consentAt?.toLocaleDateString("en-US", { timeZone: "America/New_York" }) ?? ""}` : "No SMS consent recorded"}
              </p>
              {previous > 0 && <p className="mt-2 text-xs text-steel">{previous} other request{previous === 1 ? "" : "s"} from this number</p>}
            </section>
            <section className="rounded-lg border border-line bg-white p-5 text-sm">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-steel">Vehicle</h2>
              <p className="mt-2 text-lg font-semibold">{lead.vehicle || "Vehicle not given"}</p>
              <p className="text-ink/80">Needs: {lead.partType || "part"}</p>
              {lead.stockNo && <p className="mt-2">Stock No. <a href={`/ref?q=${encodeURIComponent(lead.stockNo)}`} target="_blank" className="font-mono font-semibold text-gold-dark hover:underline">{lead.stockNo}</a></p>}
              {lead.vin && <p className="mt-2 font-mono tracking-wide">{lead.vin}</p>}
              {lead.sourcePage && <p className="mt-2 break-all text-xs text-steel">From page: {lead.sourcePage}</p>}
            </section>
            <section className="space-y-3 rounded-lg border border-line bg-white p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-steel">Quick actions</h2>
              <div className="flex flex-wrap gap-2">
                {me && lead.assignedTo !== me ? <QuickBtn id={lead.id} action="assign-me" label="Assign to me" /> : null}
                <QuickBtn id={lead.id} action="logged-call" label="I called them" />
                <QuickBtn id={lead.id} action="follow-1" label="Follow up tomorrow" />
                <QuickBtn id={lead.id} action="follow-3" label="In 3 days" />
                <QuickBtn id={lead.id} action="follow-7" label="In a week" />
                {lead.followUpAt && <QuickBtn id={lead.id} action="follow-clear" label="Clear follow-up" />}
              </div>
              <p className="text-xs text-steel">
                {lead.firstReplyAt ? `First reply ${Math.max(0, Math.round((lead.firstReplyAt.getTime() - lead.createdAt.getTime()) / 60000))} min after the request.` : "Not contacted by staff yet."}
                {lead.followUpAt ? ` Follow-up ${lead.followUpAt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" })}.` : ""}
              </p>
            </section>
            <form key={`${lead.status}-${lead.assignedTo}-${lead.followUpAt?.getTime()}-${lead.saleCents}-${lead.updatedAt.getTime()}`} action={updateLead} className="space-y-3 rounded-lg border border-line bg-white p-5">
              <input type="hidden" name="id" value={lead.id} />
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-steel">Status
                  <select name="status" defaultValue={lead.status} className="field mt-1 !py-2 capitalize">{LEAD_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
                </label>
                <label className="block text-xs font-semibold text-steel">Assigned to
                  <select name="assignedTo" defaultValue={lead.assignedTo ?? ""} className="field mt-1 !py-2"><option value="">Unassigned</option>{staff.map((n) => <option key={n}>{n}</option>)}</select>
                </label>
                <label className="block text-xs font-semibold text-steel">Follow-up date
                  <input type="date" name="followUpAt" defaultValue={lead.followUpAt ? nyDate(lead.followUpAt) : ""} className="field mt-1 !py-2" />
                </label>
                <label className="block text-xs font-semibold text-steel">Sale amount
                  <input name="sale" inputMode="decimal" placeholder="$0" defaultValue={lead.saleCents ? (lead.saleCents / 100).toFixed(0) : ""} className="field mt-1 !py-2" />
                </label>
              </div>
              <label className="block text-xs font-semibold text-steel">Internal notes
                <textarea name="notes" defaultValue={lead.notes ?? ""} rows={3} className="field mt-1 font-normal" />
              </label>
              <button className="btn-dark w-full !py-2.5">Save</button>
              <p className="text-xs text-steel">Set the status to Won and enter the sale amount so it counts toward revenue on the dashboard. Won or lost also stops the automatic follow-up texts.</p>
            </form>
            <section className="rounded-lg border border-line bg-white p-5 text-xs text-ink/80">
              <h2 className="font-semibold uppercase tracking-wider text-steel">Source: {sourceOf(lead.source, lead.gclid)}</h2>
              <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-all font-mono">{JSON.stringify({ ...src, ...(lead.gclid ? { gclid: lead.gclid } : {}) }, null, 2)}</pre>
            </section>
          </div>

          {/* text conversation */}
          <section className="flex min-h-[560px] flex-col overflow-hidden rounded-lg border border-line bg-white">
            <div className="flex items-center gap-2 border-b border-line px-5 py-3">
              <h2 className="font-semibold">Text conversation</h2>
              {convo?.optedOut && <span className="rounded bg-bad px-2 py-0.5 text-xs font-bold text-white">OPTED OUT</span>}
            </div>
            <div className="flex max-h-[640px] flex-1 flex-col-reverse overflow-y-auto bg-paper px-5 py-4">
              <div className="space-y-3">
                {convo?.messages.map((m) =>
                  m.direction === "note" ? (
                    <div key={m.id} className="mx-auto max-w-lg whitespace-pre-line rounded-md border border-dashed border-line bg-white px-3 py-2 text-xs text-steel">{m.body}</div>
                  ) : (
                    <div key={m.id} className={`flex ${m.direction === "out" ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${m.direction === "out" ? "rounded-br-sm bg-ink text-white" : "rounded-bl-sm bg-white shadow-sm"}`}>
                        <div className="whitespace-pre-line">{m.body}</div>
                        <div className={`mt-1 text-[10px] ${m.direction === "out" ? "text-white/50" : "text-steel"}`}>
                          {m.author === "auto" ? "Auto-reply · " : m.author === "staff" ? "Staff · " : ""}
                          {m.status === "queued" && m.scheduledAt ? `Scheduled, not sent yet · ${m.scheduledAt.toLocaleString("en-US", TIME)} ET` : m.status === "cancelled" ? "Cancelled, not sent" : `${m.createdAt.toLocaleString("en-US", TIME)} ET`}
                          {m.status === "simulated" && " · simulated (no SMS sent)"}
                          {m.status === "failed" && " · FAILED"}
                        </div>
                        {m.status === "failed" && m.error && <div className="mt-1.5 break-words rounded-md bg-bad/90 px-2 py-1.5 text-[11px] leading-snug text-white">{m.error}</div>}
                      </div>
                    </div>
                  ),
                )}
                {!convo?.messages.length && <p className="py-16 text-center text-sm text-steel">No messages yet.</p>}
              </div>
            </div>
            {convo ? (
              <Composer
                key={convo.id}
                conversationId={convo.id}
                draft={convo.aiDraft || ""}
                draftNote={convo.aiDraftNote || ""}
                disabled={convo.optedOut}
                quickParts={suggested.filter((p) => p.price > 0).map((p) => ({
                  label: `${p.year} ${p.make} ${p.model} ${p.partType} – ${money(p.price)}`,
                  payText: `Here's a secure link to buy the ${p.year} ${p.make} ${p.model} ${p.partType} (${money(p.price)}): ${payLink(p)}`,
                }))}
              />
            ) : (
              <p className="border-t border-line p-4 text-sm text-steel">This lead came from checkout and has no text conversation. Call the customer, or they can text us first.</p>
            )}
          </section>

          {/* AI suggested units */}
          <section className="self-start rounded-lg border border-line bg-white p-5">
            <h2 className="font-semibold">AI suggested units</h2>
            {suggested.length === 0 ? (
              <p className="mt-2 text-sm text-steel">{convo?.aiDraft ? "None in stock matched. Check partner yards." : "No AI draft yet. Use “Write AI draft” below the conversation."}</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {suggested.map((p) => (
                  <li key={p.id} className="rounded-md border border-line p-2.5 text-sm">
                    <a href={`/parts/${p.slug}`} target="_blank" className="font-semibold hover:text-gold-dark">{p.year} {p.make} {p.model} {p.partType}</a>
                    <div className="text-xs text-steel">{p.spec} · {p.mileage?.toLocaleString() ?? "?"} mi · Stock No. {p.stockNo}</div>
                    <div className="font-display text-lg">{priceOr(p.price, "No price set")}</div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function QuickBtn({ id, action, label }: { id: string; action: string; label: string }) {
  return (
    <form action={quickAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      <button className="rounded-full border border-line px-3 py-1.5 text-xs font-medium hover:border-ink">{label}</button>
    </form>
  );
}
