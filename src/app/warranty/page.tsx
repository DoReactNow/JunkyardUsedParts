import Link from "next/link";
import { PageHero, PageShell } from "@/components/site-chrome";
import { BUSINESS, TEL_HREF, smsWithBody } from "@/lib/business";
import { ChatIcon, PhoneIcon, CheckIcon } from "@/components/icons";

export const metadata = {
  title: "Warranty: Used Engines & Transmissions",
  description: `${BUSINESS.warrantyAdj.replace(/^./, (c) => c.toUpperCase())} parts warranty on every used engine and transmission from ${BUSINESS.name}, with pickup and replacement at our cost on approved claims.`,
  alternates: { canonical: "/warranty" },
};

const AT_A_GLANCE: [string, string][] = [
  ["Length", `${BUSINESS.warranty} from the delivery date`],
  ["Applies to", "Every used engine and transmission (remanufactured units: as stated on the listing)"],
  ["Remedy", "Replacement unit, or a refund if no replacement is available"],
  ["Freight on approved claims", "Paid by us, both ways"],
  ["Report a problem within", `${BUSINESS.replacementDays} days of delivery`],
  ["Labor & fluids", "Not included"],
];

const COVERED = [
  "Internal mechanical failure that stops the part working the way the factory intended",
  "Engines: block, cylinder heads, crankshaft, camshafts, pistons, rods and other internal moving parts",
  "Transmissions: case, valve body, gear sets, clutch packs and other internal parts",
  "Freight to collect the faulty unit and to deliver its replacement",
];

const NOT_COVERED = [
  "Labor to remove or install the part, towing, diagnostic time, rental vehicles or lost income",
  "Fluids, filters, gaskets, seals, belts, hoses and other wear items",
  "External bolt-on parts such as sensors, solenoids, wiring, pumps, turbochargers and intake or exhaust parts",
  "Damage caused by overheating, running low on oil or fluid, incorrect installation, racing, towing beyond rating or other misuse",
  "A part that's been taken apart, modified or repaired without our written approval",
];

const KEEP_VALID: [string, string][] = [
  ["Use a professional installer", "The part must be installed by a licensed repair shop or ASE-certified technician. Keep their invoice."],
  ["Start fresh", "Engines: new oil, oil filter, coolant and thermostat at installation. Transmissions: new fluid and filter, and flush the cooler lines."],
  ["Fix the cause", "If the old unit failed from overheating or a cooling problem, the radiator, fan and water pump need to be checked and repaired first."],
  ["Keep the paperwork", "Hold on to receipts for parts, fluids and installation. We'll ask for them with any claim."],
  ["Ask before opening it up", "Contact us before anyone disassembles the part. Opening it without our written OK ends the warranty. Changing the transmission filter, as required above, doesn't count as opening it."],
];

export default function WarrantyPage() {
  return (
    <PageShell>
      <PageHero
        crumbs={[{ name: "Home", href: "/" }, { name: "Warranty", href: "/warranty" }]}
        eyebrow="Warranty terms"
        title={<>A {BUSINESS.warrantyAdj} warranty, <span className="text-gold-grad">in plain English.</span></>}
      >
        Every used engine and transmission we sell is covered for {BUSINESS.warranty} from the day it&apos;s delivered. If a covered part fails, we collect it and ship you a replacement. The freight is on us.
      </PageHero>

      <section className="mx-auto max-w-7xl px-4 py-14 md:px-6">
        <h2 className="headline text-[2.2rem] leading-none">At a glance</h2>
        <dl className="mt-6 grid overflow-hidden rounded-2xl border border-line bg-white sm:grid-cols-2 lg:grid-cols-3">
          {AT_A_GLANCE.map(([k, v]) => (
            <div key={k} className="border-b border-line p-5 sm:border-r">
              <dt className="text-[12px] font-bold uppercase tracking-[0.14em] text-steel">{k}</dt>
              <dd className="mt-1.5 text-[16px] font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mx-auto grid max-w-7xl gap-5 px-4 pb-14 md:px-6 lg:grid-cols-2">
        <div className="card p-6 sm:p-8">
          <h2 className="headline text-[1.9rem] leading-none text-ok">What&apos;s covered</h2>
          <ul className="mt-5 space-y-3">
            {COVERED.map((x) => (
              <li key={x} className="flex gap-3 text-[15px] leading-relaxed">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-ok/10 text-ok"><CheckIcon className="size-3" /></span>{x}
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-6 sm:p-8">
          <h2 className="headline text-[1.9rem] leading-none text-bad">What isn&apos;t covered</h2>
          <ul className="mt-5 space-y-3">
            {NOT_COVERED.map((x) => (
              <li key={x} className="flex gap-3 text-[15px] leading-relaxed text-steel">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-bad/10 text-[13px] font-bold text-bad">×</span>{x}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="eyebrow">Your part of the deal</div>
          <h2 className="headline mt-2 text-[2.2rem] leading-none">Five steps that keep your warranty valid</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            {KEEP_VALID.map(([t, d], i) => (
              <li key={t} className="rounded-2xl border border-line bg-paper p-5">
                <span className="headline grid size-10 place-items-center rounded-lg bg-gold-grad text-[18px] text-ink">{i + 1}</span>
                <b className="mt-3 block text-[16px]">{t}</b>
                <span className="mt-1 block text-[14px] leading-relaxed text-steel">{d}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 md:px-6 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <div className="text-[12px] font-bold uppercase tracking-[0.2em] text-gold-2">If something goes wrong</div>
            <h2 className="headline mt-2 text-[2.4rem] leading-[1]">Tell us first. We&apos;ll take it from there.</h2>
            <p className="mt-4 max-w-xl text-[15.5px] leading-relaxed text-white/65">
              Contact us within {BUSINESS.replacementDays} days of delivery with your Stock No. (JU-…) and a description of the problem. Once a claim is approved, we arrange pickup of the faulty unit and ship a replacement at our cost. If we can&apos;t supply a replacement, we refund what you paid for the part.
            </p>
            <Link href="/warranty-claim" className="btn-gold mt-6">Start a warranty claim →</Link>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 sm:p-8">
            <h3 className="text-[18px] font-bold">Questions about coverage?</h3>
            <p className="mt-2 text-[14.5px] leading-relaxed text-white/65">Ask before you buy and we&apos;ll explain exactly what applies to the unit you&apos;re looking at. {BUSINESS.contactHours}.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a href={smsWithBody("Hi, I have a question about the warranty: ")} className="btn-gold"><ChatIcon /> Text us</a>
              <a href={TEL_HREF} className="btn-outline-light"><PhoneIcon /> {BUSINESS.phoneDisplay}</a>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-12 text-[13.5px] leading-relaxed text-steel md:px-6">
        This warranty is limited to repair, replacement or refund of the part itself and is the only warranty we give, express or implied, to the extent the law allows.
        Our total liability is limited to the price paid for the part. See also our <Link href="/shipping-returns" className="font-semibold text-ink underline decoration-gold underline-offset-2">shipping &amp; returns policy</Link> and <Link href="/terms" className="font-semibold text-ink underline decoration-gold underline-offset-2">terms of sale</Link>.
      </section>
    </PageShell>
  );
}
