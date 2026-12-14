import type { Metadata } from "next";
import { BUSINESS, TEL_HREF, smsForStock, smsWithBody } from "@/lib/business";
import { findRef } from "@/lib/refs";
import { PageHero, PageShell } from "@/components/site-chrome";
import { QuoteForm } from "@/components/quote-form";
import { ChatIcon, PhoneIcon, CheckIcon } from "@/components/icons";

export const metadata: Metadata = {
  title: "Get a Free Used Engine or Transmission Quote",
  description: `Send your VIN or vehicle and a parts specialist texts you matching used engines or transmissions with mileage, warranty and a delivered price. ${BUSINESS.contactHours}.`,
  alternates: { canonical: "/get-a-quote" },
};

const WHAT = [
  "The units that fit your exact VIN, not just the model",
  "Donor mileage and price for each unit",
  `${BUSINESS.warrantyAdj.replace(/^./, (c) => c.toUpperCase())} warranty on every used unit`,
  "Free freight to your repair shop, or a home-delivery quote",
  "Photos of the actual unit on request",
];

/** ?stock=JU-1A2B3C (the quote links on a listing) keeps the request tied to that listing. */
export default async function QuotePage({ searchParams }: { searchParams: Promise<{ stock?: string }> }) {
  const stock = String((await searchParams).stock ?? "").slice(0, 20);
  const found = stock ? await findRef(stock).catch(() => null) : null;
  const stockNo = found?.ref;
  return (
    <PageShell stockNo={stockNo}>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Get a quote", href: "#" }]} eyebrow="Free quote · no obligation" title={<>Get a Firm Price, <span className="text-gold-grad">Texted to You</span></>}>
        Tell us your VIN or vehicle and which part you need. A parts specialist checks fitment and texts you your options, usually within minutes during business hours.
      </PageHero>
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 md:px-6 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h2 className="headline text-[2.2rem] leading-[1]">What you&apos;ll get back</h2>
          <ul className="mt-5 space-y-3">
            {WHAT.map((w) => (
              <li key={w} className="flex gap-3 text-[15.5px]">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-ok/10 text-ok"><CheckIcon className="size-3.5" /></span>
                {w}
              </li>
            ))}
          </ul>
          <div className="mt-8 rounded-2xl bg-ink p-6 text-white">
            <div className="text-[15px] font-bold">Prefer to talk it through?</div>
            <p className="mt-1 text-[14px] text-white/65">{BUSINESS.contactHours}.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a href={stockNo ? smsForStock(stockNo) : smsWithBody("Hi, I'd like a quote. My VIN is: ")} className="btn-gold"><ChatIcon /> Text {BUSINESS.smsDisplay}</a>
              <a href={TEL_HREF} className="btn-outline-light"><PhoneIcon /> Call {BUSINESS.phoneDisplay}</a>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-white p-6 shadow-lift sm:p-8">
          <div className="eyebrow">Takes about 30 seconds</div>
          <h2 className="headline mt-1 text-[2rem] leading-[1]">Your quote request</h2>
          {found && <p className="mt-2 text-[14.5px] text-steel">{found.part?.title ?? found.views[0]?.title}</p>}
          <div className="mt-5"><QuoteForm placement="get-a-quote" submitLabel="Text Me My Quote" stockNo={stockNo} partSlug={found?.part?.slug} defaultPartType={found?.part ? (["Engine", "Transmission"].includes(found.part.partType) ? found.part.partType : "Other") : undefined} /></div>
        </div>
      </div>
    </PageShell>
  );
}
