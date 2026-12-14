import Link from "next/link";
import { PageHero, PageShell } from "@/components/site-chrome";
import { BUSINESS, TEL_HREF, smsWithBody } from "@/lib/business";
import { ChatIcon, PhoneIcon } from "@/components/icons";

export const metadata = {
  title: "FAQ: Buying a Used Engine or Transmission",
  description: `Answers on fitment, mileage options, pricing, freight delivery, the ${BUSINESS.warrantyAdj} warranty and replacements when you buy a used engine or transmission from ${BUSINESS.name}.`,
  alternates: { canonical: "/faq" },
};

type QA = [string, string];
const GROUPS: { id: string; title: string; items: QA[] }[] = [
  {
    id: "fitment",
    title: "Getting the right part",
    items: [
      ["How do you make sure the engine or transmission fits?", "We go by your VIN, not just the year and model. Your VIN identifies the vehicle and, on most makes, its factory engine. The transmission often isn't in the VIN itself, so a specialist uses the VIN to look up the right version and matches it to the unit before anything is shipped."],
      ["Where can I find my VIN?", "Look through the windshield at the bottom corner on the driver's side, or check the sticker on the driver's door jamb. It's also printed on your registration and insurance card. It's 17 characters long and never contains the letters I, O or Q."],
      ["Can I order without a VIN?", "You can start with the year, make, model and engine size, and we'll point you to the right listing. We still need the VIN to confirm the match before your order ships."],
      ["What do the different specs on a listing mean?", "They are the details the factory used to tell versions apart, such as engine size, the VIN code letter, drivetrain (2WD, 4WD, AWD) or a transmission gear ratio. If you're unsure which one is yours, text us the VIN and we'll tell you."],
      ["Are these new, used or rebuilt parts?", "Listings marked used are original factory (OEM) units taken from donor vehicles, tested and inspected, and sold with their real mileage. A few listings are remanufactured units, and those say so in the title."],
      ["What's attached to the engine or transmission?", "It depends on the donor vehicle, so bolt-on parts like sensors, brackets or the torque converter can vary from unit to unit. Ask us before you pay and we'll confirm exactly what's on yours."],
    ],
  },
  {
    id: "pricing",
    title: "Prices, options & ordering",
    items: [
      ["Why does one listing show several prices?", "Each price is a separate unit with its own donor mileage, from our own yard or our supplier network. Lower-mileage units cost a little more. Every option on a listing carries the same warranty and the same free shipping to a repair shop."],
      ["Is the price I see the price I pay?", `For delivery to a repair shop in the ${BUSINESS.freeDeliveryArea}, yes. Freight is included. Home delivery and delivery to Alaska or Hawaii are priced separately, and we text you that cost before anything ships.`],
      ["Some listings say “Call for price.” Why?", "Those units are priced on request, usually because availability or the exact spec needs checking first. Text or call and we'll quote you within minutes during business hours."],
      ["How do I place an order?", `Pick your unit on the product page and check out online, or text ${BUSINESS.smsDisplay} and a specialist will set it up for you. Either way we confirm the fit against your VIN before shipping.`],
      ["Can I see the actual unit before I buy?", "Yes. Text us the Stock No. from the listing (it starts with JU-) and we'll send photos of the exact unit. Photos on the website are example photos unless they say otherwise."],
      ["Can you find a part that isn't listed?", "Usually, yes. Only part of what we can source is listed online. Send your VIN through the quote form or by text and we'll come back with options, mileage and a delivered price."],
    ],
  },
  {
    id: "shipping",
    title: "Shipping & delivery",
    items: [
      ["How is an engine or transmission shipped?", "By freight truck, strapped and wrapped on a pallet. We text you the tracking details once it's on its way."],
      ["How long does delivery take?", `Most orders arrive ${BUSINESS.deliveryDays} after you order, depending on your location.`],
      ["Do you deliver to homes?", "Yes. Home delivery is available and quoted by text before your part ships. Free shipping applies to repair shops and business addresses."],
      ["Do you ship to every state?", `Yes, all 50 states. Free shop delivery covers the ${BUSINESS.freeDeliveryArea}; Alaska and Hawaii are quoted individually.`],
      ["Can I pick my part up?", "No. Every order is shipped by freight, so there's no pickup option."],
      ["What should I check when it arrives?", "Look the pallet and the part over before the driver leaves. If anything is damaged, write it on the delivery receipt before signing and send us a photo the same day."],
    ],
  },
  {
    id: "warranty",
    title: "Warranty & problems",
    items: [
      ["What warranty comes with a used part?", `Every used engine and transmission has a ${BUSINESS.warrantyAdj} parts warranty, starting the day it's delivered. Remanufactured units carry the warranty stated on their listing.`],
      ["What happens if the part is faulty?", `Let us know within ${BUSINESS.replacementDays} days of delivery. Once the claim is approved we collect the faulty unit and send a replacement, with freight paid by us both ways. If no replacement is available, you get a refund.`],
      ["Does the warranty pay for labor?", "No. The warranty covers the part. Labor, towing, fluids, rentals and other repair costs aren't included."],
      ["How do I keep my warranty valid?", "Have a professional mechanic install the part, replace the fluids and filters during installation, keep the receipts, and don't open up the part without our written OK first."],
      ["Can I return a part I no longer need?", "We don't accept change-of-mind returns; every sale is final unless the part has a problem. That's why we check your VIN and offer photos before you pay."],
      ["How do I start a claim?", "Follow the steps on our warranty claim page, or text us your Stock No. and a description of the problem."],
    ],
  },
  {
    id: "contact",
    title: "Talking to us",
    items: [
      ["When can I reach someone?", `${BUSINESS.contactHours}.`],
      ["Do I need to call to buy?", "No. You can order online, and anything you'd like to double-check can be done by text."],
      ["Where are you based?", `${BUSINESS.city}, ${BUSINESS.state}. We ship orders nationwide by freight.`],
      ["Do you work with repair shops?", "Yes. Shops get free freight to their address, one point of contact per order and quick quotes by text. See our page for repair shops."],
    ],
  },
];

export default function FaqPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: GROUPS.flatMap((g) => g.items).map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
  return (
    <PageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "FAQ", href: "/faq" }]} eyebrow="Frequently asked questions" title={<>Buying a Used Engine or Transmission? <span className="text-gold-grad">Start Here.</span></>}>
        Everything buyers usually ask us about fitment, pricing, freight and the warranty. Can&apos;t find your answer? Text us and a real person will reply.
      </PageHero>
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 md:px-6 lg:grid-cols-[240px_1fr]">
        <nav className="lg:sticky lg:top-44 lg:self-start" aria-label="FAQ topics">
          <div className="text-[12px] font-bold uppercase tracking-[0.16em] text-steel">Topics</div>
          <ul className="mt-3 flex flex-wrap gap-2 lg:block lg:space-y-1">
            {GROUPS.map((g) => (
              <li key={g.id}>
                <a href={`#${g.id}`} className="block rounded-lg border border-line bg-white px-3 py-2 text-[14px] font-semibold hover:border-gold lg:border-0 lg:bg-transparent lg:px-2 lg:hover:bg-white">{g.title}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="space-y-12">
          {GROUPS.map((g) => (
            <section key={g.id} id={g.id} className="scroll-mt-44">
              <h2 className="headline text-[2.2rem] leading-none">{g.title}</h2>
              <div className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
                {g.items.map(([q, a]) => (
                  <details key={q} className="group px-5 py-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-bold [&::-webkit-details-marker]:hidden">
                      {q}
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-sand text-lg leading-none text-gold-dark transition group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-2.5 max-w-3xl text-[15px] leading-relaxed text-steel">{a}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-ink p-6 text-white">
            <div className="mr-auto">
              <div className="text-[17px] font-bold">Still have a question?</div>
              <div className="text-[14px] text-white/65">{BUSINESS.contactHours}.</div>
            </div>
            <a href={smsWithBody("Hi, I have a question: ")} className="btn-gold"><ChatIcon /> Text {BUSINESS.smsDisplay}</a>
            <a href={TEL_HREF} className="btn-outline-light"><PhoneIcon /> Call {BUSINESS.phoneDisplay}</a>
            <Link href="/warranty-claim" className="text-[14px] font-semibold text-gold-2 underline underline-offset-4">Start a warranty claim</Link>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
