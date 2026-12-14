import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { ADDRESS_LINE, BUSINESS, TEL_HREF, smsWithBody } from "@/lib/business";
import { PageHero, PageShell } from "@/components/site-chrome";
import { ChatIcon, PhoneIcon } from "@/components/icons";

export const dynamic = "force-dynamic"; // reads the database; nothing to prerender at build time
export const metadata: Metadata = {
  title: "About Us",
  description: `${BUSINESS.name} sells inspected used engines and transmissions from ${BUSINESS.city}, ${BUSINESS.state}: VIN-matched, ${BUSINESS.warrantyAdj} warranty, free shipping to repair shops.`,
  alternates: { canonical: "/about" },
};

const VALUES = [
  { t: "Real numbers, not “low miles”", d: "Listings show the donor vehicle's mileage and a price for each unit. Where a price isn't listed yet, the page says so and we text you one." },
  { t: "Fit is checked before it ships", d: "Engine codes and transmission versions change mid-year. We match your VIN to the unit before anything ships." },
  { t: "Built for repair shops", d: `Free freight to any repair shop in the ${BUSINESS.freeDeliveryArea}, tracking by text and one person who owns the order start to finish.` },
  { t: "Plain-English warranty", d: `A ${BUSINESS.warrantyAdj} parts warranty in writing. If a covered part fails, we pick it up and replace it at our cost.` },
];

export default async function AboutPage() {
  const [total, makes] = await Promise.all([
    db.part.count({ where: { status: "available" } }),
    db.part.groupBy({ by: ["make"], where: { status: "available" } }),
  ]);
  return (
    <PageShell>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "About us", href: "#" }]} eyebrow={`About ${BUSINESS.name}`} title={<>Used Engines &amp; Transmissions, <span className="text-gold-grad">Sold Straight</span></>}>
        We&apos;re a used engine and transmission supplier in {BUSINESS.city}, {BUSINESS.state}, shipping inspected, VIN-matched units to drivers and repair shops across the country.
      </PageHero>
      <section className="mx-auto grid max-w-7xl gap-12 px-4 py-16 md:px-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="prose-jg max-w-none">
          <h2>Why we do it this way</h2>
          <p>
            Buying a used engine or transmission online shouldn&apos;t feel like a gamble. Too often it does: vague listings, a photo of some other engine,
            fitment that&apos;s “probably right” and a warranty nobody answers the phone for.
          </p>
          <p>
            At {BUSINESS.name} you see the donor mileage and the price of each unit up front. Some listings are priced on request, and those say “Call for price”. You pick the one that fits your budget,
            send us your VIN and we confirm the fit before it ships. If you want to see it first, we text you photos of the exact unit.
          </p>
          <h2>Where the parts come from</h2>
          <p>
            Some units come from our own yard and some from our supplier network, which covers {BUSINESS.networkSize} engines and transmissions. Either way, they are pulled from donor vehicles, tested and inspected, cleaned and palletized for freight.
          </p>
          <p>
            This site has {total.toLocaleString("en-US")} listings today. If your vehicle isn&apos;t listed, text us the VIN and we&apos;ll usually find one within a day.
          </p>
        </div>
        <div className="grid content-start gap-4">
          {[
            [total.toLocaleString("en-US"), "engines & transmissions listed today"],
            [String(makes.length), "makes covered, domestic, Asian and European"],
            [BUSINESS.warranty, "parts warranty on every used unit"],
            ["$0", "freight to your repair shop"],
          ].map(([k, v]) => (
            <div key={v} className="flex items-center gap-5 rounded-2xl border border-line bg-white p-5 shadow-card">
              <span className="headline min-w-[110px] text-[36px] leading-none text-gold-dark">{k}</span>
              <span className="text-[15px] text-steel">{v}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="bg-ink py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <h2 className="headline text-[2.4rem] leading-[1] sm:text-[3rem]">What You Can Count On</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((v) => (
              <div key={v.t} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
                <div className="h-1 w-10 rounded bg-gold" />
                <div className="mt-4 text-[18px] font-bold">{v.t}</div>
                <p className="mt-2 text-[14.5px] leading-relaxed text-white/65">{v.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-14 md:px-6">
        <div>
          <h2 className="headline text-[2rem] leading-[1]">Talk to a real person</h2>
          <p className="mt-2 text-[15px] text-steel">{ADDRESS_LINE} · {BUSINESS.contactHours}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a href={smsWithBody("Hi, I have a question: ")} className="btn-gold"><ChatIcon /> Text {BUSINESS.smsDisplay}</a>
          <a href={TEL_HREF} className="btn-dark"><PhoneIcon /> Call {BUSINESS.phoneDisplay}</a>
          <Link href="/contact" className="btn-ghost">Contact page</Link>
        </div>
      </section>
    </PageShell>
  );
}
