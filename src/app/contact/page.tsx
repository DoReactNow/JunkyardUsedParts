import { PageHero, PageShell } from "@/components/site-chrome";
import { QuoteForm } from "@/components/quote-form";
import { OpenStatus } from "@/components/open-status";
import { ADDRESS_LINE, BUSINESS, SMS_HREF, TEL_HREF } from "@/lib/business";
import { ChatIcon, MailIcon, PhoneIcon, PinIcon } from "@/components/icons";

export const metadata = {
  title: "Contact Us",
  description: `Call ${BUSINESS.phoneDisplay}, text ${BUSINESS.smsDisplay} or email ${BUSINESS.email}. ${BUSINESS.contactHours}.`,
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  const ways = [
    { i: <ChatIcon className="size-5" />, t: "Text", v: BUSINESS.smsDisplay, note: `Quickest reply · ${BUSINESS.textHours}`, href: SMS_HREF },
    { i: <PhoneIcon className="size-5" />, t: "Call", v: BUSINESS.phoneDisplay, note: BUSINESS.hours, href: TEL_HREF },
    { i: <MailIcon className="size-5" />, t: "Email", v: BUSINESS.email, note: "Best for paperwork and warranty claims", href: `mailto:${BUSINESS.email}` },
  ];
  return (
    <PageShell>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Contact", href: "/contact" }]} eyebrow="Contact us" title={<>Questions? <span className="text-gold-grad">Ask a Real Person.</span></>}>
        Whether you need a quote, want photos of a unit or have a question about an order, pick whichever way suits you.
        <span className="mt-3 block text-[14px] text-white/60"><OpenStatus /></span>
      </PageHero>
      <section className="mx-auto max-w-7xl px-4 py-14 md:px-6">
        <div className="grid gap-4 md:grid-cols-3">
          {ways.map((w) => (
            <a key={w.t} href={w.href} className="card group p-6 transition hover:-translate-y-0.5 hover:border-gold">
              <span className="grid size-12 place-items-center rounded-xl bg-gold/15 text-gold-dark">{w.i}</span>
              <div className="mt-4 text-[12px] font-bold uppercase tracking-[0.14em] text-steel">{w.t}</div>
              <div className="mt-1 break-all text-[19px] font-bold group-hover:text-gold-dark">{w.v}</div>
              <div className="mt-1 text-[13.5px] text-steel">{w.note}</div>
            </a>
          ))}
        </div>
        <div className="mt-10 grid gap-8 lg:grid-cols-[1.1fr_1fr]">
          <div className="card p-6 sm:p-8">
            <div className="eyebrow">Send a request</div>
            <h2 className="headline mt-1 text-[2rem] leading-none">Tell us what you need</h2>
            <p className="mt-2 text-[14.5px] text-steel">Include your VIN if you have it. We&apos;ll text you back with options and prices.</p>
            <div className="mt-5"><QuoteForm placement="contact" /></div>
          </div>
          <div className="grid content-start gap-4">
            <div className="card flex items-start gap-4 p-6">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-ink text-gold-2"><PinIcon className="size-5" /></span>
              <div>
                <div className="text-[12px] font-bold uppercase tracking-[0.14em] text-steel">Address</div>
                <div className="mt-1 text-[16px] font-semibold">{BUSINESS.name}<br />{ADDRESS_LINE}</div>
                <div className="mt-1 text-[13.5px] text-steel">All orders ship by freight; we don&apos;t offer counter pickup.</div>
                <div className="mt-1 text-[13.5px] text-steel">Our call and text numbers have a 904 area code. Both belong to {BUSINESS.name}.</div>
              </div>
            </div>
            <iframe title={`Map: ${ADDRESS_LINE}`} className="h-72 w-full rounded-2xl border border-line" loading="lazy" src={`https://www.google.com/maps?q=${encodeURIComponent(ADDRESS_LINE)}&output=embed`} />
          </div>
        </div>
      </section>
    </PageShell>
  );
}
