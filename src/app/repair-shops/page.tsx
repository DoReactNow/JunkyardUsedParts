import Link from "next/link";
import { PageHero, PageShell } from "@/components/site-chrome";
import { QuoteForm } from "@/components/quote-form";
import { BUSINESS, TEL_HREF, smsWithBody } from "@/lib/business";
import { CameraIcon, ChatIcon, PhoneIcon, ReturnIcon, SearchIcon, ShieldIcon, TruckIcon } from "@/components/icons";

export const metadata = {
  title: "Used Engines & Transmissions for Repair Shops",
  description: `Repair shops get free freight, VIN-matched units, photos for the customer and a ${BUSINESS.warrantyAdj} warranty from ${BUSINESS.name}.`,
  alternates: { canonical: "/repair-shops" },
};

const PERKS = [
  { i: <TruckIcon className="size-5" />, t: "Freight to your bay, free", d: `No shipping charge to a shop address in the ${BUSINESS.freeDeliveryArea}. Tracking is texted to you.` },
  { i: <SearchIcon className="size-5" />, t: "Send the VIN, get the right unit", d: "We match the customer's VIN to the engine code and transmission version before it ships, so the job doesn't stall." },
  { i: <CameraIcon className="size-5" />, t: "Photos you can forward", d: "Get pictures of the actual unit to show your customer before they approve the repair." },
  { i: <ShieldIcon className="size-5" />, t: "Warranty in writing", d: `${BUSINESS.warrantyAdj.replace(/^./, (c) => c.toUpperCase())} parts coverage with terms you can print and attach to the work order.` },
  { i: <ReturnIcon className="size-5" />, t: "Problems handled for you", d: `If a part is faulty within ${BUSINESS.replacementDays} days, we book the pickup and ship a replacement at our cost.` },
  { i: <ChatIcon className="size-5" />, t: "Quotes by text", d: `Text ${BUSINESS.smsDisplay} ${BUSINESS.textHours.toLowerCase()} and get mileage options and prices back fast.` },
];

export default function RepairShopsPage() {
  return (
    <PageShell>
      <PageHero
        crumbs={[{ name: "Home", href: "/" }, { name: "For repair shops", href: "/repair-shops" }]}
        eyebrow="For repair shops"
        title={<>Keep the Job Moving. <span className="text-gold-grad">We&apos;ll Handle the Part.</span></>}
      >
        Used engines and transmissions for independent shops and fleets: matched to your customer&apos;s VIN, priced up front and delivered free to your door.
      </PageHero>
      <section className="mx-auto max-w-7xl px-4 py-14 md:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PERKS.map((p) => (
            <div key={p.t} className="card p-6">
              <span className="grid size-11 place-items-center rounded-xl bg-gold/15 text-gold-dark">{p.i}</span>
              <h2 className="mt-4 text-[18px] font-bold">{p.t}</h2>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-steel">{p.d}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="bg-white py-14">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 md:px-6 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <h2 className="headline text-[2.4rem] leading-none">How shops order from us</h2>
            <ol className="mt-6 space-y-4 text-[15.5px]">
              {[
                "Text or submit the customer's VIN and the part you need.",
                "We reply with the matching units, each with mileage and a delivered price.",
                "Approve one (photos on request) and pay online or through a secure payment link we text you.",
                "It ships to your shop on a pallet; tracking comes by text.",
              ].map((s, i) => (
                <li key={s} className="flex gap-4">
                  <span className="headline grid size-9 shrink-0 place-items-center rounded-lg bg-ink text-[16px] text-gold-2">{i + 1}</span>
                  <span className="pt-1.5 text-steel">{s}</span>
                </li>
              ))}
            </ol>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={smsWithBody("Hi, I'm with a repair shop. The VIN is: ")} className="btn-gold"><ChatIcon /> Text a VIN</a>
              <a href={TEL_HREF} className="btn-dark"><PhoneIcon /> {BUSINESS.phoneDisplay}</a>
              <Link href="/warranty" className="btn-ghost">Warranty terms</Link>
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-paper p-6 sm:p-8">
            <div className="eyebrow">Shop quote request</div>
            <h2 className="headline mt-1 text-[1.9rem] leading-none">Get prices for a job</h2>
            <div className="mt-5"><QuoteForm placement="repair-shops" /></div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
