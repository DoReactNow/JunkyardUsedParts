import Link from "next/link";
import { PageHero, PageShell } from "@/components/site-chrome";
import { BUSINESS, smsWithBody } from "@/lib/business";
import { ChatIcon, TruckIcon } from "@/components/icons";

export const metadata = {
  title: "Shipping & Returns Policy",
  description: `Free freight to repair shops in the ${BUSINESS.freeDeliveryArea}, home delivery by quote, typical delivery in ${BUSINESS.deliveryDays}, and pickup and replacement at our cost on approved warranty claims.`,
  alternates: { canonical: "/shipping-returns" },
};

const RATES: [string, string, string][] = [
  ["Repair shop or business address", `${BUSINESS.freeDeliveryArea.replace(/^./, (c) => c.toUpperCase())}`, "Free"],
  ["Home / residential address", `${BUSINESS.freeDeliveryArea.replace(/^./, (c) => c.toUpperCase())}`, "Quoted by text before shipping"],
  ["Any address", "Alaska & Hawaii", "Quoted by text before shipping"],
];

const CLAIM = [
  ["Contact us", `Text ${BUSINESS.smsDisplay} or email ${BUSINESS.email} within ${BUSINESS.replacementDays} days of delivery. Include your Stock No. (JU-…) and what's wrong.`],
  ["We review it", "A specialist checks the details, usually within one business day, and may ask your mechanic a few questions."],
  ["We collect it", "For an approved claim we book the freight pickup and pay for it. Please don't ship anything back on your own."],
  ["You get a replacement", "A matching unit ships to you at our cost. If we can't supply one, we refund the price of the part."],
];

export default function ShippingReturnsPage() {
  return (
    <PageShell>
      <PageHero
        crumbs={[{ name: "Home", href: "/" }, { name: "Shipping & returns", href: "/shipping-returns" }]}
        eyebrow="Shipping & returns policy"
        title={<>Free freight to your shop. <span className="text-gold-grad">We cover problems both ways.</span></>}
      >
        How your engine or transmission gets to you, what it costs, and what happens if there&apos;s a problem with the part.
      </PageHero>

      <section className="mx-auto max-w-7xl px-4 py-14 md:px-6">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <h2 className="headline text-[2.2rem] leading-none">Shipping costs</h2>
            <div className="mt-5 overflow-x-auto rounded-2xl border border-line bg-white">
              <table className="w-full min-w-[480px] text-[14.5px]">
                <thead className="bg-sand text-left text-[12px] uppercase tracking-wider text-steel">
                  <tr><th className="px-4 py-3">Delivered to</th><th className="px-4 py-3">Where</th><th className="px-4 py-3">Freight</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {RATES.map(([a, b, c]) => (
                    <tr key={a + b}><td className="px-4 py-3 font-semibold">{a}</td><td className="px-4 py-3">{b}</td><td className={`px-4 py-3 font-semibold ${c === "Free" ? "text-ok" : ""}`}>{c}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="prose-jg mt-8">
              <h3>How it ships</h3>
              <p>Engines and transmissions travel by freight truck, strapped and wrapped on a pallet, and the shipment is insured. Once your order leaves us, we text you the carrier and tracking number.</p>
              <h3>How long it takes</h3>
              <p>Most orders are delivered {BUSINESS.deliveryDays} after you order. Remote areas can take a little longer. We ship every order; there&apos;s no local pickup.</p>
              <h3>Home delivery</h3>
              <p>Freight carriers charge more for residential drop-offs, and many homes need a liftgate truck. Choose home delivery at checkout and we text you the exact cost to your ZIP code before anything ships. The delivery charge is only added once you agree to it.</p>
            </div>
          </div>
          <aside className="h-fit rounded-2xl border border-gold/40 bg-white p-6 shadow-card">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-gold/15 text-gold-dark"><TruckIcon className="size-5" /></span>
              <h2 className="text-[18px] font-bold">On delivery day</h2>
            </div>
            <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-[15px] leading-relaxed text-steel marker:font-bold marker:text-gold-dark">
              <li>Check the pallet and the part before the driver leaves.</li>
              <li>Write any damage on the delivery receipt <b className="text-ink">before you sign</b>.</li>
              <li>Take photos and text them to {BUSINESS.smsDisplay} the same day.</li>
            </ol>
            <p className="mt-4 text-[13.5px] text-steel">Damage that isn&apos;t noted on the receipt is very hard to claim from the carrier later.</p>
          </aside>
        </div>
      </section>

      <section id="replacement" className="scroll-mt-40 bg-ink text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 md:px-6">
          <div className="text-[12px] font-bold uppercase tracking-[0.2em] text-gold-2">{BUSINESS.replacementDays}-day replacement</div>
          <h2 className="headline mt-2 max-w-3xl text-[2.4rem] leading-[1]">If the part has a problem, here&apos;s what happens</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {CLAIM.map(([t, d], i) => (
              <li key={t} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                <span className="headline text-[2.2rem] leading-none text-gold-2">0{i + 1}</span>
                <h3 className="mt-2 text-[17px] font-bold">{t}</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-white/65">{d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-[14px] text-white/60">
            Replacements are covered by our <Link href="/warranty" className="font-semibold text-white underline decoration-gold underline-offset-2">warranty terms</Link>. Labor, towing and fluids aren&apos;t included.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 md:px-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="card p-6 sm:p-8">
            <h2 className="headline text-[1.9rem] leading-none">No change-of-mind returns</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-steel">
              Because every unit is matched to your VIN before it ships, sales are final unless the part has a problem covered by the warranty. If you&apos;re unsure about anything, check the fit with us and ask for photos before you pay.
            </p>
          </div>
          <div className="card p-6 sm:p-8">
            <h2 className="headline text-[1.9rem] leading-none">If we can&apos;t fill your order</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-steel">
              If a unit turns out to be unavailable or doesn&apos;t match your VIN before it ships, we&apos;ll offer you an alternative. If you&apos;d rather not take it, we refund your payment in full.
            </p>
          </div>
        </div>
        <a href={smsWithBody("Hi, I have a question about shipping: ")} className="btn-gold mt-8"><ChatIcon /> Ask about shipping: {BUSINESS.smsDisplay}</a>
      </section>
    </PageShell>
  );
}
