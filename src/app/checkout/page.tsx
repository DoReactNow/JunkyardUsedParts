import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/site-chrome";
import { CheckoutForm, type CheckoutPartData } from "./checkout-form";
import { BUSINESS } from "@/lib/business";
import { db } from "@/lib/db";
import { listedOptions, unitOptions, unitRef } from "@/lib/unit-options";
import { partImages } from "@/components/part-card";
import { TrackData } from "@/components/track-data";

export const metadata: Metadata = {
  title: "Secure Order Checkout | Junkyard Used Parts",
  description:
    "Complete your auto part purchase at Junkyard Used Parts with our secure checkout process. Fitment is verified against your VIN before anything ships.",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{
  slug?: string;
  tier?: string;
  delivery?: string;
  vin?: string;
  year?: string;
  make?: string;
  model?: string;
  type?: string;
  product_type?: string;
  spec?: string;
  price?: string;
  agent?: string;
  miles?: string;
}>;

export default async function CheckoutPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const slug = sp.slug?.trim();
  const initialTier = parseInt(sp.tier || "0", 10);
  const initialDelivery = sp.delivery === "home" ? ("home" as const) : ("shop" as const);
  const initialVin = sp.vin?.toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, "").slice(0, 17) || "";
  const agent = sp.agent || "";

  let partData: CheckoutPartData | null = null;

  if (slug) {
    try {
      const part = await db.part.findUnique({ where: { slug } });
      if (part) {
        const options = listedOptions(part);
        const images = partImages(part);
        partData = {
          slug: part.slug,
          title: `${part.year} ${part.make} ${part.model} Used ${part.partType}`,
          option: part.spec || part.title,
          sku: part.stockNo || part.slug,
          image: images.files[0] || "/img/part.svg",
          warranty: part.warranty || `${BUSINESS.warrantyAdj} warranty`,
          units: options.map((o) => ({
            tier: o.tier,
            label: o.label,
            miles: o.miles || null,
            price: o.price,
            warranty: part.warranty || `${BUSINESS.warrantyAdj} warranty`,
          })),
          year: String(part.year),
          makeModel: `${part.make} ${part.model}`,
          productType: part.partType,
          agent,
        };
      }
    } catch (e) {
      console.warn("Could not load part from DB by slug (checkout fallback enabled):", e);
    }
  }

  // Handle vehicle spec query if slug not provided or not in DB
  if (!partData && sp.year && sp.make && sp.model) {
    const yr = parseInt(sp.year, 10);
    const mk = sp.make.trim();
    const md = sp.model.trim();
    const pt = (sp.product_type || sp.type || "Part").trim();
    const spc = (sp.spec || "").trim();
    const vehicle = { year: yr, make: mk, model: md, partType: pt, spec: spc };

    let options: { tier: number; label: string; price: number; miles: number }[] | null = null;
    try {
      options = await unitOptions(vehicle);
    } catch {}

    const images = partImages({ imageUrl: null, partType: pt, make: mk, model: md, spec: spc });
    const fallbackPrice = sp.price ? parseInt(sp.price.replace(/\D/g, ""), 10) : 0;
    const fallbackMiles = sp.miles ? parseInt(sp.miles.replace(/\D/g, ""), 10) : 0;

    const finalUnits =
      options && options.length > 0
        ? options.map((o) => ({
            tier: o.tier,
            label: o.label,
            miles: o.miles || null,
            price: o.price,
            warranty: `${BUSINESS.warrantyAdj} warranty`,
          }))
        : [
            {
              tier: 0,
              label: "Quoted",
              miles: fallbackMiles || null,
              price: fallbackPrice || 0,
              warranty: `${BUSINESS.warrantyAdj} warranty`,
            },
          ];

    partData = {
      title: `${yr} ${mk} ${md} Used ${pt}`,
      option: spc || `${mk} ${md}`,
      sku: unitRef(vehicle),
      image: images.files[0] || "/img/part.svg",
      warranty: `${BUSINESS.warrantyAdj} warranty`,
      units: finalUnits,
      year: String(yr),
      makeModel: `${mk} ${md}`,
      productType: pt,
      agent,
    };
  }

  const unit = partData?.units[Math.max(0, Math.min(partData.units.length - 1, initialTier || 0))];
  return (
    <PageShell>
      <TrackData type="checkout_start" unitRef={partData?.sku} meta={partData ? { title: partData.title, ...(unit ? { price: unit.price } : {}) } : {}} />
      <div className="border-b border-line bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 md:px-6 lg:py-10">
          <nav className="text-sm text-steel" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-ink">
              Home
            </Link>{" "}
            <span className="mx-1.5 text-line">/</span>
            {partData?.slug && (
              <>
                <Link href={`/parts/${partData.slug}`} className="hover:text-ink">
                  {partData.title}
                </Link>
                <span className="mx-1.5 text-line">/</span>
              </>
            )}
            <span className="text-ink font-medium">Checkout</span>
          </nav>
          <p className="eyebrow mt-4 text-gold-dark">Direct Order</p>
          <h1 className="font-serif mt-1 text-[2.6rem] leading-[1.02] tracking-tight text-ink sm:text-[3.4rem]">
            Secure Order <span className="text-gold-grad">Checkout</span>
          </h1>
          <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-steel">
            Place your order and lock in your unit with a {BUSINESS.warrantyAdj} nationwide warranty.
            Our parts team verifies fitment against your VIN before anything ships.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 md:px-6 lg:py-12">
        {partData ? (
          <CheckoutForm
            part={partData}
            initialTier={initialTier}
            initialDelivery={initialDelivery}
            initialVin={initialVin}
          />
        ) : (
          <div className="mx-auto max-w-xl rounded-3xl border border-line bg-white p-10 text-center shadow-card">
            <h2 className="font-serif text-[2.2rem] leading-tight text-ink">Choose your part first</h2>
            <p className="mt-2.5 text-[15px] text-steel leading-relaxed">
              Find your engine or transmission in our catalog, pick a unit and click Buy Now to proceed through checkout.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link href="/used-engines" className="btn-gold">
                Shop Used Engines
              </Link>
              <Link href="/used-transmissions" className="btn-ghost">
                Shop Used Transmissions
              </Link>
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}
