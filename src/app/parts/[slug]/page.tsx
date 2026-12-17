import type { Part } from "@prisma/client";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { PartCard, partImages } from "@/components/part-card";
import { ProductView } from "@/components/product-view";
import { PageShell } from "@/components/site-chrome";
import { SoldShowcase } from "@/components/trust";
import { siteUrl } from "@/lib/business";
import { catalogPath, drivetrainMismatch, type Kind } from "@/lib/catalog";
import { normalizeModel } from "@/lib/models";
import { db } from "@/lib/db";
import { listPricedFirst, money, partUrl, warrantyAdj, partTypeLabel } from "@/lib/inventory";
import { salesSummary } from "@/lib/site-data";
import { listedOptions } from "@/lib/unit-options";
import { recordRefView } from "@/lib/refs";
import { TrackData } from "@/components/track-data";
import { stripVinSlug } from "@/lib/vin";
import Link from "next/link";
import { codeName, codeOf, codePath, codeShort, codesFor } from "@/lib/codes";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const part = await db.part.findUnique({ where: { slug: (await params).slug } });
  if (!part) return {};
  // Full spec titles run past 100 characters; search results show about 60.
  const miles = part.mileage ? `, ${Math.round(part.mileage / 1000)}K Miles` : "";
  const code = await listedCode(part);
  const name = `${part.year} ${part.make} ${normalizeModel(part.make, part.model)} Used ${code ? `${codeShort(code.kind, code.code, code.size)} ${part.partType}` : partTypeLabel(part.partType, part.spec)}`;
  const full = `${name}${miles}`;
  // ~150 characters that say what a searcher weighs: price, VIN check, warranty, free freight. Shorter wording for long names.
  const price = part.price > 0 ? money(part.price) : "Text us for a price";
  const warranty = `${warrantyAdj(part.warranty)} warranty`;
  const description = [
    `${full}. ${price}, matched to your VIN before it ships, ${warranty} and free freight to your repair shop.`,
    `${full}. ${price}, VIN-matched, ${warranty}, free freight to your shop.`,
    `${full}. ${price}, VIN-matched, ${warranty}.`,
  ].find((d) => d.length <= 160) ?? `${full}. ${price}.`;
  return {
    // Units without a price have nothing a searcher can act on yet: kept live for shoppers, out of the index.
    // Same for a 2WD unit listed under an AWD model name (the plain-model listing is the one to index).
    ...(part.price > 0 && !drivetrainMismatch(part) ? {} : { robots: { index: false, follow: true } }),
    // The layout adds " | Junkyard Used Parts"; past ~65 characters drop it so the part itself stays visible.
    title: full.length + 16 > 65 ? { absolute: full } : full,
    description,
    alternates: { canonical: `/parts/${part.slug}` },
    // Share previews show the part (its own photo, or the labelled example photo) instead of the site card.
    openGraph: { images: [partImages(part).files[0]] },
  };
}

/**
 * Free freight to a repair shop in the lower 48 (what /shipping-returns and /our-process say): carrier pickup in
 * 1–3 business days, most deliveries 5–7 days after ordering. Home delivery and Alaska/Hawaii are quoted by text,
 * so they are not listed as free.
 */
const LOWER_48 = [
  "AL", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI",
  "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX",
  "UT", "VT", "VA", "WA", "WV", "WI", "WY",
];
const SHOP_SHIPPING = {
  "@type": "OfferShippingDetails",
  shippingLabel: "Free freight to a repair shop",
  shippingRate: { "@type": "MonetaryAmount", value: 0, currency: "USD" },
  shippingDestination: { "@type": "DefinedRegion", addressCountry: "US", addressRegion: LOWER_48 },
  deliveryTime: {
    "@type": "ShippingDeliveryTime",
    handlingTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 3, unitCode: "DAY" },
    // handling + transit = the 5–7 days the shipping policy promises
    transitTime: { "@type": "QuantitativeValue", minValue: 4, maxValue: 4, unitCode: "DAY" },
  },
};

/** The engine or transmission code page this part belongs on (5.7L HEMI, LMG, 4L60E), when that page exists. */
async function listedCode(part: Part) {
  const kind: Kind | null = part.partType === "Engine" ? "used-engines" : part.partType === "Transmission" ? "used-transmissions" : null;
  if (!kind) return null;
  const c = codeOf(kind, part.spec, part.make, part.year);
  if (!c) return null;
  const facet = (await codesFor(kind)).find((f) => f.code === c);
  return facet ? { kind, code: c, size: facet.size, count: facet.count } : null;
}

/** "3 months" → 3 MON, "1 year" → 12 MON (schema.org QuantitativeValue, UN/CEFACT unit code). */
function warrantyMonths(w: string) {
  const n = parseInt(w, 10);
  if (!n) return null;
  return /year/i.test(w) ? n * 12 : n;
}

/**
 * Product + BreadcrumbList structured data. Only the business's own photos go in `image`: the
 * example photos show a different unit. No shippingDetails yet: delivery is free to repair shops
 * only and home delivery is quoted by text, which Google's shipping fields can't express honestly.
 */
function productJsonLd(part: Part, sold: boolean) {
  const base = siteUrl();
  const url = `${base}${partUrl(part)}`;
  const model = normalizeModel(part.make, part.model);
  const kind: Kind | null = part.partType === "Engine" ? "used-engines" : part.partType === "Transmission" ? "used-transmissions" : null;
  const images = partImages(part);
  const months = warrantyMonths(part.warranty);
  const miles = part.mileage ? `${part.mileage.toLocaleString("en-US")} miles, ` : "";
  const description =
    part.description ||
    `Used ${part.partType.toLowerCase()} for a ${part.year} ${part.make} ${model}${part.spec ? `, ${part.spec}` : ""}. ` +
      `${miles ? `${miles}matched` : "Matched"} to your VIN before it ships, with a ${warrantyAdj(part.warranty)} warranty.`;
  const crumbs = [
    { name: "Home", href: "/" },
    ...(kind
      ? [
          { name: `${part.partType}s`, href: catalogPath(kind) },
          { name: part.make, href: catalogPath(kind, part.make) },
          { name: model, href: catalogPath(kind, part.make, part.model) },
        ]
      : [{ name: "Parts", href: "/parts" }]),
    { name: part.title, href: partUrl(part) },
  ];
  return [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: part.title,
      description,
      url,
      sku: part.stockNo || part.slug,
      category: `Vehicle Parts & Accessories > ${part.partType}s`,
      brand: { "@type": "Brand", name: part.make },
      itemCondition: "https://schema.org/UsedCondition",
      ...(images.kind === "own" ? { image: images.files.map((f) => (f.startsWith("http") ? f : `${base}${f}`)) } : {}),
      isAccessoryOrSparePartFor: {
        "@type": "Car",
        name: `${part.year} ${part.make} ${model}`,
        brand: { "@type": "Brand", name: part.make },
        model,
        vehicleModelDate: String(part.year),
      },
      ...(part.mileage
        ? { additionalProperty: [{ "@type": "PropertyValue", name: "Mileage", value: part.mileage, unitCode: "SMI" }] }
        : {}),
      // A unit without a price (stored as 0, "call for price") gets no Offer: "$0" would be a false price to Google.
      ...(part.price > 0 && { offers: {
        "@type": "Offer",
        url,
        price: part.price,
        priceCurrency: "USD",
        availability: sold ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
        itemCondition: "https://schema.org/UsedCondition",
        seller: { "@id": `${base}/#business` },
        ...(months
          ? { warranty: { "@type": "WarrantyPromise", durationOfWarranty: { "@type": "QuantitativeValue", value: months, unitCode: "MON" } } }
          : {}),
        shippingDetails: SHOP_SHIPPING,
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: "US",
          returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
          merchantReturnLink: `${base}/shipping-returns`,
        },
      } }),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: `${base}${c.href}` })),
    },
  ];
}

/** Old listing URLs carried a VIN from the sales sheet; send them to the cleaned slug (suffix allowed for collisions). */
async function vinFreeSlug(slug: string) {
  const clean = stripVinSlug(slug);
  if (clean === slug || !clean) return null;
  const hit =
    (await db.part.findUnique({ where: { slug: clean }, select: { slug: true } })) ??
    (await db.part.findFirst({ where: { slug: { startsWith: `${clean}-` } }, select: { slug: true }, orderBy: { createdAt: "asc" } }));
  return hit?.slug ?? null;
}

export default async function PartPage({ params }: { params: Params }) {
  const { slug } = await params;
  const part = await db.part.findUnique({ where: { slug } });
  if (!part) {
    const target = await vinFreeSlug(slug);
    if (target) permanentRedirect(`/parts/${target}`);
    notFound();
  }

  const [siblings, sales, code] = await Promise.all([
    listPricedFirst({
      where: { status: "available", year: part.year, make: part.make, model: part.model, partType: part.partType, NOT: { id: part.id } },
      orderBy: [{ price: "asc" }],
      take: 6,
    }),
    salesSummary(),
    listedCode(part),
  ]);
  const codeLink = code ? (
    <Link href={codePath(code.kind, code.code)} className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-white px-5 py-4 text-sm font-semibold shadow-card transition hover:border-gold">
      <span>See all {code.count} used {codeName(code.kind, code.code, code.size)} {code.kind === "used-engines" ? "engines" : "transmissions"}</span>
      <span aria-hidden>→</span>
    </Link>
  ) : null;
  const sold = part.status !== "available";
  const listed = sold ? [] : listedOptions(part);
  const options = listed.length ? listed : null;
  recordRefView(part.stockNo || part.slug, partUrl(part), part.title, options);

  const jsonLd = productJsonLd(part, sold);

  return (
    <PageShell stockNo={part.stockNo || undefined}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <TrackData type="part_view" unitRef={part.stockNo || part.slug} meta={{ title: part.title, ...(options?.[0] ? { price: options[0].price } : {}) }} />
      <ProductView
        year={part.year}
        make={part.make}
        model={part.model}
        partType={part.partType}
        spec={part.spec}
        unitRef={part.stockNo || part.slug}
        options={options}
        checkout={{ slug: part.slug }}
        images={partImages(part)}
        condition={part.condition}
        description={part.description}
        specs={(part.specs ?? {}) as Record<string, string>}
        productSlug={part.slug}
        notice={sold ? "This unit has sold. We can usually source another one, so send us your VIN." : undefined}
        proof={sales ? <SoldShowcase summary={sales} /> : undefined}
        more={
          siblings.length || codeLink ? (
            <>
              {codeLink}
              {siblings.length > 0 && <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{siblings.map((p) => <PartCard key={p.id} part={p} />)}</div>}
            </>
          ) : undefined
        }
      />
    </PageShell>
  );
}
