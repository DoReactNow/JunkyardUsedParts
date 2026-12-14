import { partTypeLabel } from "@/lib/inventory";
import Link from "next/link";
import { BUSINESS, TEL_HREF, smsWithBody } from "@/lib/business";
import { catalogPath } from "@/lib/catalog";
import { normalizeModel } from "@/lib/models";
import { checkedSpecs, deliveryWindow, specFacts, vinMark } from "@/lib/spec-sheet";
import type { UnitOption } from "@/lib/unit-options";
import { ProductGallery } from "./product-gallery";
import { QuoteForm } from "./quote-form";
import { UnitPicker } from "./unit-picker";
import { QuoteStepper } from "./quote-stepper";
import { VinCheck } from "./vin-check";
import { CameraIcon, ChatIcon, CheckIcon, PhoneIcon, ReturnIcon, SearchIcon, ShieldIcon, TruckIcon } from "./icons";

export type ProductViewProps = {
  year: number;
  make: string;
  model: string;
  partType: string;
  spec: string;
  unitRef: string;
  options: UnitOption[] | null; // null: priced by a specialist
  checkout: Record<string, string>;
  images: { files: string[]; kind: "own" | "example" | "illustration" };
  condition?: string;
  description?: string;
  productSlug?: string; // lets the VIN check compare against this listing
  notice?: string;
  sameYears?: number[];
  otherSpecs?: { label: string; href: string }[];
  more?: React.ReactNode; // other units for this vehicle
  proof?: React.ReactNode;
  specs?: Record<string, string>; // catalog spec sheet: Displacement, Drivetrain, Fuel...
};

const INCLUDED: [string, string][] = [
  ["VIN fitment check", "We confirm your VIN against this unit before it ships"],
  ["Photos on request", "Text the Stock No. and we send pictures of this exact unit"],
  [`${BUSINESS.warrantyAdj} parts warranty`, "Covers internal mechanical failure, with written terms"],
  [`${BUSINESS.replacementDays}-day problem cover`, "Approved claims get pickup and a replacement at our cost, or a refund"],
  ["Free freight to repair shops", `Anywhere in the ${BUSINESS.freeDeliveryArea}. Home delivery is quoted by text`],
  [`Arrives in ${BUSINESS.deliveryDays}`, "Strapped on a pallet, tracked by text"],
];

const STEPS: [string, string][] = [
  ["VIN verification", "A specialist matches your VIN to the unit's engine code, drivetrain and options before anything else happens."],
  ["Final inspection", "Engines are tested for compression and transmissions for shift quality. Both are checked for leaks, cracks and missing parts."],
  ["Clean & photograph", "It's washed down and photographed. Ask and we text you the photos before it ships."],
  ["Palletize", "Strapped and wrapped on a pallet so it arrives the way it left."],
  ["Shipping & tracking", "A freight carrier takes it to your shop (free) or home (quoted). Tracking comes by text."],
  ["Delivered", `Usually ${BUSINESS.deliveryDays} from your order. Check it over before you sign.`],
];

function faqs(word: string): { q: string; a: string; href: string; link: string }[] {
  return [
    { q: `How do I know this ${word} fits?`, a: `Give us your VIN at checkout or text it to ${BUSINESS.smsDisplay}. We read the factory engine code, drivetrain and options from it and confirm the match before shipping. The free check on this page gives you a first answer right away.`, href: "/our-process", link: "How it works" },
    { q: "Are the photos of this exact unit?", a: "The photo on this page is an example. Text us the Stock No. and we'll send pictures of the actual unit before you pay.", href: "/our-process", link: "How it works" },
    { q: "What does the warranty cover?", a: `For ${BUSINESS.warranty} from delivery, internal mechanical failures that stop the part working as designed. Labor, towing, fluids and external bolt-on parts are not covered.`, href: "/warranty", link: "Full warranty terms" },
    { q: "What do I need to do to keep the warranty?", a: "Use a professional installer, replace fluids and filters at installation, fix whatever caused the old unit to fail, keep your receipts, and ask us before anyone opens the part up.", href: "/warranty", link: "Warranty requirements" },
    { q: "What does shipping cost?", a: `Nothing to a repair shop in the ${BUSINESS.freeDeliveryArea}. Home delivery and Alaska or Hawaii are quoted by text before shipping. Most orders arrive in ${BUSINESS.deliveryDays}.`, href: "/shipping-returns", link: "Shipping policy" },
    { q: "What should I check on delivery?", a: "Inspect the pallet and part before the driver leaves, and write any damage on the receipt before you sign.", href: "/shipping-returns", link: "Delivery checklist" },
    { q: "What if the part is faulty?", a: `Tell us within ${BUSINESS.replacementDays} days of delivery. Once approved, we collect it and send a replacement at our cost, or refund you if none is available.`, href: "/warranty-claim", link: "Start a claim" },
    { q: "Can I return it if I don't need it anymore?", a: "No, sales are final unless the part has a covered problem. That's why we confirm the fit and offer photos before you buy.", href: "/shipping-returns", link: "Returns policy" },
    { q: `What's attached to the ${word}?`, a: "That varies with the donor vehicle. Text us the Stock No. and we'll tell you exactly what's on this unit.", href: "/contact", link: "Contact us" },
  ];
}

function VinDiagram({ code, positions }: { code: string; positions: number[] }) {
  return (
    <ol className="grid grid-cols-[repeat(17,minmax(0,1fr))] gap-0.5 sm:gap-1" aria-label={`VIN character ${positions.join(" and ")} should read ${code}`}>
      {Array.from({ length: 17 }, (_, i) => {
        const hit = positions.indexOf(i + 1);
        return (
          <li key={i} className={`grid aspect-[3/4] place-items-center rounded text-[10px] font-semibold tabular-nums sm:rounded-md sm:text-[13px] ${hit >= 0 ? "bg-gold-grad text-ink" : "bg-white/[0.07] text-white/35"}`}>
            {hit >= 0 ? code[hit] : i + 1}
          </li>
        );
      })}
    </ol>
  );
}

function Rows({ title, rows }: { title: string; rows: [string, React.ReactNode][] }) {
  return (
    <div>
      <h3 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-gold-2">{title}</h3>
      <dl className="mt-3 divide-y divide-white/10 border-t border-white/10">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-5 py-3 text-[14px]">
            <dt className="text-white/50">{k}</dt>
            <dd className="text-right font-medium text-white/90">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The product page: one layout for listed parts and for units we source to order. */
export function ProductView(p: ProductViewProps) {
  const word = p.partType.toLowerCase();
  const vehicle = `${p.year} ${p.make} ${normalizeModel(p.make, p.model)}`;
  const name = `${vehicle} used ${word}`;
  const kind = p.partType === "Engine" ? "used-engines" : p.partType === "Transmission" ? "used-transmissions" : null;
  const delivery = deliveryWindow();
  const facts = specFacts(p.spec, p.partType);
  const mark = vinMark(p.spec);
  const sms = `Hi, I'm interested in Stock No. ${p.unitRef}: ${vehicle} used ${word}${p.spec ? `, ${p.spec}` : ""}. My VIN is: `;
  const label = p.images.kind === "example" ? "Example photo" : p.images.kind === "illustration" ? "Illustration" : undefined;
  const crumbs = kind
    ? [
        { name: `${p.partType}s`, href: catalogPath(kind) },
        { name: p.make, href: catalogPath(kind, p.make) },
        { name: normalizeModel(p.make, p.model), href: catalogPath(kind, p.make, p.model) },
      ]
    : [{ name: "Parts", href: "/parts" }];

  return (
    <>
      <div className="border-b border-line bg-white">
        <nav className="mx-auto flex max-w-7xl flex-wrap items-center gap-1.5 px-4 py-3.5 text-[13px] text-steel md:px-6" aria-label="Breadcrumb">
          <Link href="/" className="-my-3 inline-block py-3 hover:text-ink">Home</Link>
          {crumbs.map((c) => (
            <span key={c.href} className="flex items-center gap-1.5">
              <span className="text-line">/</span>
              <Link href={c.href} className="-my-3 inline-block py-3 hover:text-ink">{c.name}</Link>
            </span>
          ))}
          <span className="text-line">/</span>
          <span className="text-ink">{p.year}</span>
        </nav>
      </div>

      <section className="mx-auto max-w-7xl px-4 py-8 md:px-6 md:py-10">
        <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[minmax(0,1fr)_26.5rem] xl:gap-x-12">
          {/* Column 1, Row 1 (Left): Gallery */}
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <ProductGallery files={p.images.files} alt={p.images.kind === "own" ? name : p.images.kind === "example" ? `${vehicle} ${word} (example photo)` : `${p.partType} illustration`} label={label} />
          </div>

          {/* Column 2, Rows 1 & 2 (Right): Category badges, Title, and Sticky Buy Box */}
          <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
              <span className="flex items-center gap-1.5 rounded-full bg-ok/10 px-2.5 py-1 font-semibold text-ok"><span className="live-dot size-1.5 rounded-full bg-ok" />{p.options && p.options.length > 1 ? `${p.options.length} mileage options` : "Available to order"}</span>
              <span className="rounded-full bg-sand px-2.5 py-1 text-steel">Inspected · VIN-matched</span>
            </div>
            <header className="mt-3">
              <h1 className="font-serif text-[2.2rem] leading-[1.05] sm:text-[2.7rem] text-ink">{vehicle} <span className="text-gold-dark">Used {partTypeLabel(p.partType, p.spec ?? "")}</span></h1>
              {p.spec && <p className="mt-2 text-[15px] font-medium text-steel">{p.spec}</p>}
              <p className="mt-3 inline-flex flex-wrap items-baseline gap-x-2 rounded-lg border border-gold/50 bg-gold-light/25 px-3 py-1.5 text-[14px] text-ink">
                <span>Stock No.</span>
                <b className="select-all font-mono text-[16px] tracking-wide">{p.unitRef}</b>
              </p>
              <p className="mt-1.5 text-[12.5px] text-steel">Give us this number when you call or text, so we pull up this exact listing.</p>
            </header>
            {p.notice && <p className="mt-3 rounded-xl border border-bad/30 bg-bad/5 px-4 py-3 text-[14px] font-medium text-bad">{p.notice}</p>}

            <div className="mt-5 lg:sticky lg:top-[8.5rem] lg:z-10">
              <div className="card p-5 sm:p-6 shadow-card border border-line bg-white">
                {p.options ? (
                  <UnitPicker name={name} spec={p.spec} options={p.options} unitRef={p.unitRef} checkout={p.checkout} delivery={delivery} />
                ) : (
                  <div>
                    <div className="eyebrow">Priced by a specialist</div>
                    <h2 className="font-serif mt-2 text-[1.8rem] leading-none">We&apos;ll text you your options</h2>
                    <p className="mt-2.5 text-[14px] leading-relaxed text-steel">Send your VIN and we&apos;ll text you the units that fit, each with mileage and a delivered price.</p>
                    <div className="mt-4 flex flex-wrap gap-2.5">
                      <a href={smsWithBody(sms)} className="btn-gold !h-11 text-sm"><ChatIcon className="size-3.5" /> Text {BUSINESS.smsDisplay}</a>
                      <a href={TEL_HREF} className="btn-ghost !h-11 text-sm"><PhoneIcon className="size-3.5" /> Call</a>
                    </div>
                    <div className="mt-6 border-t border-line pt-5">
                      <QuoteForm defaultVin={`${vehicle} ${p.spec}`.trim()} defaultPartType={p.partType === "Engine" || p.partType === "Transmission" ? p.partType : "Other"} partSlug={p.productSlug} stockNo={p.unitRef} />
                    </div>
                  </div>
                )}
              </div>
              {p.options && (
                <div className="card mt-4 p-5 sm:p-6">
                  <QuoteStepper title={name} unitRef={p.unitRef} partSlug={p.productSlug} partType={p.partType} />
                </div>
              )}
            </div>
          </div>

          {/* Column 1, Row 2 (Left): Free Fit Check, Included with every unit, Photo promise, Other specs, Description */}
          <div className="grid min-w-0 gap-6 lg:col-start-1 lg:row-start-2">
            <div className="card p-5 sm:p-7">
              <div className="eyebrow text-gold-dark">Free fit check</div>
              <h2 className="font-serif mb-4 mt-1 text-[1.9rem] leading-none">Make sure it fits your vehicle</h2>
              <VinCheck partType={p.partType} productSlug={p.productSlug} stockNo={p.unitRef} />
            </div>

            <div className="card p-5 sm:p-6">
              <h2 className="text-[13px] font-bold uppercase tracking-[0.14em]">Included with every unit</h2>
              <ul className="mt-4 divide-y divide-line">
                {INCLUDED.map(([title, text]) => (
                  <li key={title} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-ok/10 text-ok"><CheckIcon className="size-3" /></span>
                    <span className="text-[14px]"><b className="block font-semibold">{title}</b><span className="text-steel">{text}</span></span>
                  </li>
                ))}
              </ul>
            </div>

            <a href={smsWithBody(sms)} className="flex items-center gap-4 rounded-2xl bg-ink p-5 text-white transition hover:bg-ink-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 text-gold-2"><CameraIcon /></span>
              <span className="text-[14px] text-white/70">
                <b className="block text-white">Want to see this exact unit?</b>
                Text us Stock No. {p.unitRef} and we&apos;ll send photos.
              </span>
              <span className="ml-auto text-gold-2" aria-hidden>→</span>
            </a>

            {p.otherSpecs && p.otherSpecs.length > 0 && (
              <div className="card p-5 sm:p-7">
                <h2 className="text-[13px] font-bold uppercase tracking-[0.14em]">Different spec on your {vehicle}?</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {p.otherSpecs.map((s) => (
                    <Link key={s.href} href={s.href} className="rounded-full border border-line bg-white px-3.5 py-2 text-[13.5px] font-medium transition hover:border-gold hover:bg-gold-light/15">{s.label}</Link>
                  ))}
                </div>
              </div>
            )}
            {p.description && <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink/80">{p.description}</p>}
          </div>
        </div>
      </section>

      <section className="bg-ink text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 md:px-6 md:py-20">
          <div className="text-[12px] font-medium uppercase tracking-[0.2em] text-gold-2">The spec sheet</div>
          <h2 className="font-serif mt-3 text-[2.4rem] leading-[1.03] sm:text-[3.2rem]">Everything about this {word}</h2>
          {mark && (
            <div className="mt-8 max-w-3xl rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
              <h3 className="text-[15px] font-semibold">Match it to your VIN</h3>
              <div className="mt-4"><VinDiagram {...mark} /></div>
              <p className="mt-4 text-[14px] leading-relaxed text-white/60">
                Character {mark.positions.join(" and ")} of your VIN should read <b className="text-gold-light">{mark.code}</b>. We check this before anything ships.
              </p>
            </div>
          )}
          <div className="mt-10 grid gap-10 md:grid-cols-2 lg:grid-cols-3">
            <Rows
              title={`The ${word}`}
              rows={[
                ...Object.entries(checkedSpecs(p.specs ?? {}, p.spec)).filter(([k]) => !facts.some(([f]) => f === k)).slice(0, 6) as [string, string][],
                ...facts,
                ...(mark ? ([["VIN code", `${mark.code} · digit ${mark.positions.join(" & ")}`]] as [string, string][]) : []),
                ...(p.spec ? ([["Factory spec", p.spec]] as [string, string][]) : []),
              ]}
            />
            <Rows
              title="Your vehicle and unit"
              rows={[
                ["Vehicle", vehicle],
                ...(p.sameYears && p.sameYears.length > 1 ? ([["Same spec listed for", p.sameYears.join(", ")]] as [string, string][]) : []),
                ["Condition", p.condition || "Used OEM"],
                ["Warranty", `${BUSINESS.warrantyAdj}, parts`],
                ["Replacement", `${BUSINESS.replacementDays} days, at our cost`],
                ["Stock No.", p.unitRef],
              ]}
            />
            <Rows
              title="Shipping"
              rows={[
                ["Method", "Freight, on a pallet"],
                ["Delivers to", BUSINESS.coverage],
                ["Repair shop delivery", "Free, lower 48 states"],
                ["Home delivery", "Quoted by text"],
                ["Estimated delivery", delivery],
                ["Tracking", "By text"],
              ]}
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 md:px-6 md:py-20">
        <div className="eyebrow">Once you order</div>
        <h2 className="font-serif mt-2 text-[2.4rem] leading-[1.03] sm:text-[3.2rem]">What happens next</h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="card flex gap-4 p-5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-[14px] font-bold tabular-nums text-gold-light">{i + 1}</span>
              <span>
                <b className="block">{title}</b>
                <span className="mt-1 block text-[14px] leading-relaxed text-steel">{text}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            [<ShieldIcon key="s" className="size-5 shrink-0 text-gold-dark" />, "Warranty terms", "/warranty"],
            [<TruckIcon key="t" className="size-5 shrink-0 text-gold-dark" />, "Shipping policy", "/shipping-returns"],
            [<ReturnIcon key="r" className="size-5 shrink-0 text-gold-dark" />, "Return policy", "/shipping-returns"],
          ].map(([icon, text, href]) => (
            <Link key={text as string} href={href as string} className="flex items-center gap-3 rounded-xl border border-line bg-white p-4 text-[14px] font-semibold transition hover:border-gold">
              {icon} {text} <span className="ml-auto text-gold-dark" aria-hidden>→</span>
            </Link>
          ))}
        </div>
      </section>

      {p.proof}

      <section className="border-t border-line bg-sand/50">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 md:px-6 md:py-20 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <div className="eyebrow">Straight answers</div>
            <h2 className="font-serif mt-2 text-[2.4rem] leading-[1.03] sm:text-[3.2rem]">What buyers ask first</h2>
            <p className="mt-4 text-[15px] leading-relaxed text-steel">Each answer comes from our published policies. Need something else? {BUSINESS.contactHours}.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={smsWithBody(sms)} className="btn-dark"><ChatIcon /> Text {BUSINESS.smsDisplay}</a>
              <a href={TEL_HREF} className="btn-ghost"><PhoneIcon /> Call {BUSINESS.phoneDisplay}</a>
            </div>
          </div>
          <div className="divide-y divide-line border-y border-line">
            {faqs(word).map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16.5px] font-semibold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line text-gold-dark transition group-open:rotate-45 group-open:border-gold">+</span>
                </summary>
                <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-steel">
                  {f.a} <Link href={f.href} className="font-medium text-ink underline decoration-gold underline-offset-2">{f.link}</Link>
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {p.more && (
        <section className="mx-auto max-w-7xl px-4 py-14 md:px-6 md:py-20">
          <div className="eyebrow">More options</div>
          <h2 className="font-serif mt-2 text-[2.4rem] leading-[1.03] sm:text-[3.2rem]">Not quite this one?</h2>
          <div className="mt-8">{p.more}</div>
          {kind && (
            <Link href={catalogPath(kind, p.make, p.model)} className="btn-ghost mt-8"><SearchIcon /> See every {p.make} {p.model} {word}</Link>
          )}
        </section>
      )}
    </>
  );
}
