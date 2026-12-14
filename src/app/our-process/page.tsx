import Link from "next/link";
import { PageHero, PageShell } from "@/components/site-chrome";
import { Reveal } from "@/components/reveal";
import { BUSINESS, TEL_HREF, smsWithBody } from "@/lib/business";
import { ChatIcon, PhoneIcon } from "@/components/icons";

export const metadata = {
  title: "How It Works: Ordering a Used Engine or Transmission",
  description: `From VIN check to freight delivery: how ${BUSINESS.name} matches, inspects, photographs and ships your used engine or transmission.`,
  alternates: { canonical: "/our-process" },
};

const BEFORE = [
  { t: "Find your unit", d: "Use the part finder, search by engine or transmission code, or send us your VIN. Most listings show the donor mileage and a price for each unit; the rest say “Call for price” and we text you one." },
  { t: "Confirm the fit", d: "Send your VIN with the order (or before it). We match the factory engine code, transmission version and drivetrain to the unit you picked." },
  { t: "See it if you want to", d: "Ask by text and we send photos of the exact unit. If it isn't what you expected, you don't have to buy it." },
];

const AFTER = [
  { t: "Final check", d: "Engines are tested for compression and transmissions for shift quality. Then we check for cracks, leaks and missing parts before the unit is released." },
  { t: "Clean and palletize", d: "It's washed down, drained for freight, then strapped and wrapped on a pallet." },
  { t: "Freight pickup", d: `A freight carrier collects it, usually within 1–3 business days. You get the tracking number by text.` },
  { t: "Delivery", d: `Most orders arrive ${BUSINESS.deliveryDays} after ordering. Free to a repair shop; home delivery is quoted first.` },
  { t: "Covered after delivery", d: `Your ${BUSINESS.warrantyAdj} warranty starts on delivery day. Problems within ${BUSINESS.replacementDays} days get pickup and a replacement at our cost.` },
];

export default function ProcessPage() {
  return (
    <PageShell>
      <PageHero
        crumbs={[{ name: "Home", href: "/" }, { name: "How it works", href: "/our-process" }]}
        eyebrow="How it works"
        title={<>Your Order, <span className="text-gold-grad">Step by Step</span></>}
      >
        Buying an engine or transmission online works best when nothing is a surprise. Here&apos;s exactly what happens before and after you pay, and who you deal with along the way.
      </PageHero>

      <section className="mx-auto max-w-7xl px-4 py-14 md:px-6">
        <div className="eyebrow">Before you pay</div>
        <h2 className="headline mt-2 text-[2.4rem] leading-none">Three checks that get the right part</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {BEFORE.map((s, i) => (
            <Reveal key={s.t} delay={i * 70}>
              <div className="card h-full p-6">
                <span className="headline text-[3rem] leading-none text-gold-dark">{String.fromCharCode(65 + i)}</span>
                <h3 className="mt-3 text-[19px] font-bold">{s.t}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-steel">{s.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-ink py-14 text-white">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="text-[12px] font-bold uppercase tracking-[0.2em] text-gold-2">After you order</div>
          <h2 className="headline mt-2 text-[2.4rem] leading-none">From order to delivery</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-5">
            {AFTER.map((s, i) => (
              <Reveal as="li" key={s.t} delay={i * 70} className="relative border-t-2 border-gold pt-5">
                <span className="absolute -top-3 left-0 grid size-6 place-items-center rounded-full bg-gold text-[12px] font-bold text-ink">{i + 1}</span>
                <h3 className="text-[17px] font-bold">{s.t}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-white/65">{s.d}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-14 md:px-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="card p-6 sm:p-8">
          <h2 className="headline text-[2rem] leading-none">One contact, start to finish</h2>
          <p className="mt-3 text-[15.5px] leading-relaxed text-steel">
            The specialist who confirms your fit is the one who texts you the tracking number and answers if anything comes up later. No ticket numbers, no starting over with someone new.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/warranty" className="btn-ghost">Warranty terms</Link>
            <Link href="/shipping-returns" className="btn-ghost">Shipping &amp; returns</Link>
          </div>
        </div>
        <div className="rounded-2xl bg-gold-grad p-6 text-ink sm:p-8">
          <h2 className="headline text-[2rem] leading-none">Ready when you are</h2>
          <p className="mt-2 text-[15px] text-ink/80">Send your VIN and we&apos;ll point you to the right unit. {BUSINESS.contactHours}.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href={smsWithBody("Hi, I need a part. My VIN is: ")} className="btn-dark"><ChatIcon /> Text your VIN</a>
            <a href={TEL_HREF} className="btn bg-white/70 text-ink hover:bg-white"><PhoneIcon /> {BUSINESS.phoneDisplay}</a>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
