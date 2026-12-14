"use client";

import { useState, useRef, useMemo } from "react";
import Link from "next/link";
import { BUSINESS } from "@/lib/business";
import { readAttribution } from "@/lib/attribution";
import { CheckIcon, PhoneIcon, ShieldIcon, TruckIcon } from "@/components/icons";

export interface PartUnit {
  tier: number;
  label: string;
  miles: number | null;
  price: number;
  warranty: string;
}

export interface CheckoutPartData {
  slug?: string;
  title: string;
  option: string;
  sku: string;
  image: string;
  warranty: string;
  units: PartUnit[];
  year: string;
  makeModel: string;
  productType: string;
  agent?: string;
}

interface CheckoutFormProps {
  part: CheckoutPartData;
  initialTier?: number;
  initialDelivery?: "shop" | "home";
  initialVin?: string;
}

const STATES = "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");

function detectCardBrand(num: string): "Visa" | "Mastercard" | "Amex" | "Discover" | null {
  const clean = num.replace(/\D/g, "");
  if (!clean) return null;
  if (/^4/.test(clean)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(clean)) return "Mastercard";
  if (/^3[47]/.test(clean)) return "Amex";
  if (/^(6011|65|64[4-9]|622)/.test(clean)) return "Discover";
  return null;
}

function formatCardNumber(val: string): string {
  const clean = val.replace(/\D/g, "").slice(0, 19);
  if (/^3[47]/.test(clean)) {
    const p1 = clean.slice(0, 4);
    const p2 = clean.slice(4, 10);
    const p3 = clean.slice(10, 15);
    return [p1, p2, p3].filter(Boolean).join(" ");
  }
  const parts = clean.match(/.{1,4}/g);
  return parts ? parts.join(" ") : clean;
}

const formatMoney = (n: number) => `$${n.toLocaleString("en-US")}`;

export function CheckoutForm({
  part,
  initialTier = 0,
  initialDelivery = "shop",
  initialVin = "",
}: CheckoutFormProps) {
  const [selectedTier, setSelectedTier] = useState<number>(() => {
    return part.units.some((u) => u.tier === initialTier) ? initialTier : (part.units[0]?.tier ?? 0);
  });
  const [addressType, setAddressType] = useState<"commercial" | "residential">(
    initialDelivery === "home" ? "residential" : "commercial"
  );
  const [billingSame, setBillingSame] = useState(true);
  const [cardNumber, setCardNumber] = useState("");
  const [agree, setAgree] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ orderNumber: string; name: string } | null>(null);

  const formRef = useRef<HTMLFormElement>(null);
  const unit = part.units.find((u) => u.tier === selectedTier) ?? part.units[0] ?? {
    tier: 0,
    label: "Base",
    miles: null,
    price: 0,
    warranty: part.warranty,
  };
  const cardBrand = detectCardBrand(cardNumber);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIssues({});

    if (!agree) {
      setError("Please check the box to agree to the Terms and Conditions.");
      setIssues({ agree: "Required" });
      return;
    }

    setSubmitting(true);
    const form = new FormData(e.currentTarget);
    const g = (k: string) => String(form.get(k) ?? "").trim();

    const payload = {
      slug: part.slug || "",
      tier: selectedTier,
      year: part.year,
      makeModel: part.makeModel,
      productType: part.productType,
      specification: part.option,
      sku: part.sku,
      warranty: unit.warranty,
      priceByAgent: formatMoney(unit.price),
      milesByAgent: unit.miles ? `${unit.miles.toLocaleString()} miles` : "Confirmed at quote",

      vinNumber: g("vin").toUpperCase(),
      agentName: g("agentName") || part.agent || "",

      fullName: g("shipping.name"),
      phoneNumber: g("shipping.phone"),
      email: g("shipping.email"),
      addressType,
      shopName: g("shipping.shopName"),
      address: g("shipping.street"),
      city: g("shipping.city"),
      state: g("shipping.state"),
      zip: g("shipping.zip"),
      liftGate: g("shipping.liftgate") || (addressType === "residential" ? "yes" : "no"),

      billingSame,
      billingFullName: billingSame ? g("shipping.name") : g("billing.name"),
      billingAddress: billingSame ? g("shipping.street") : g("billing.street"),
      billingCity: billingSame ? g("shipping.city") : g("billing.city"),
      billingState: billingSame ? g("shipping.state") : g("billing.state"),
      billingZip: billingSame ? g("shipping.zip") : g("billing.zip"),

      cardName: g("cardName"),
      cardNumber: g("cardNumber"),
      expMonth: g("expMonth"),
      expYear: g("expYear"),
      cvv: g("cvv"),

      termsConditions: agree,
      message: g("notes"),
      source: readAttribution("checkout"),
    };

    try {
      const res = await fetch("/api/checkout/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Failed to submit checkout order. Please check highlighted fields.");
        setIssues(json.issues || {});
        const firstField = Object.keys(json.issues || {})[0];
        if (firstField) {
          const el = document.querySelector<HTMLElement>(`[name="${firstField}"]`);
          if (el) el.focus();
        }
        return;
      }

      setDone({
        orderNumber: json.orderNumber || "JU-PENDING",
        name: (g("shipping.name") || "Customer").split(" ")[0],
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please call our order desk directly.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-line bg-white p-8 text-center shadow-card sm:p-12">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-ok/10 text-ok ring-8 ring-ok/5">
          <CheckIcon className="size-8 text-ok" />
        </span>
        <p className="eyebrow mt-5 text-gold-dark">Order Confirmed</p>
        <h2 className="font-serif mt-2 text-[2.6rem] leading-[1.02] text-ink">Thank you, {done.name}!</h2>
        <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-steel">
          Your order for the <strong>{part.title}</strong> has been received and reserved. Our order desk will verify fitment against your VIN and process your order shortly.
        </p>
        <div className="mx-auto mt-6 grid max-w-md gap-2 rounded-2xl border border-line bg-sand/30 p-5 text-left text-sm">
          <div className="flex justify-between">
            <span className="text-steel">Order number</span>
            <b className="font-mono text-ink">{done.orderNumber}</b>
          </div>
          <div className="flex justify-between">
            <span className="text-steel">Unit</span>
            <b className="text-right text-ink">
              {unit.miles ? `${unit.miles.toLocaleString()} mi · ` : ""}
              {formatMoney(unit.price)}
            </b>
          </div>
          <div className="flex justify-between">
            <span className="text-steel">Warranty</span>
            <b className="text-right text-ink">{unit.warranty}</b>
          </div>
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a href={`tel:${BUSINESS.phoneE164}`} className="btn-dark">
            <PhoneIcon className="size-4" /> Call Order Desk: {BUSINESS.phoneDisplay}
          </a>
          <Link href="/" className="btn-ghost">
            Return to Home
          </Link>
        </div>
      </div>
    );
  }

  const badFor = (name: string) => (issues[name] ? " !border-bad !ring-2 !ring-bad/30" : "");
  const errFor = (name: string) => issues[name] && <span className="text-xs font-semibold text-bad">{issues[name]}</span>;

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      autoComplete="off"
      className="grid gap-8 lg:grid-cols-[1fr_24rem] xl:grid-cols-[1fr_26.5rem] lg:gap-10"
    >
      <div className="grid min-w-0 gap-6">
        {/* Mobile top summary banner (lg:hidden) */}
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-ink p-4 text-white lg:hidden">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gold-2">Your Order</p>
            <p className="truncate font-semibold text-[14.5px]">{part.title}</p>
            <p className="text-xs text-white/60">
              {unit.miles ? `${unit.miles.toLocaleString()} mi · ` : ""}
              {unit.warranty} · {addressType === "commercial" ? "Free freight" : "Delivery quoted"}
            </p>
          </div>
          <p className="font-display shrink-0 text-[1.8rem] font-bold text-gold-light leading-none">
            {formatMoney(unit.price)}
          </p>
        </div>

        {/* Step 1: Part information */}
        <section className="rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
          <div className="flex items-start gap-4">
            <span className="font-serif grid size-11 shrink-0 place-items-center rounded-full bg-ink text-xl font-bold text-gold-light">
              1
            </span>
            <div>
              <p className="eyebrow text-gold-dark">Step 1</p>
              <h2 className="font-serif text-[1.85rem] leading-tight text-ink">Part Information</h2>
              <p className="mt-0.5 text-sm text-steel">Check the unit, then tell us which vehicle it&apos;s for.</p>
            </div>
          </div>

          <div className="mt-6 flex gap-4 rounded-2xl border border-line bg-sand/30 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={part.image}
              alt={part.title}
              className="size-20 shrink-0 rounded-xl border border-line bg-white object-contain p-1.5"
            />
            <div className="min-w-0">
              <p className="font-semibold text-ink leading-snug">{part.title}</p>
              <p className="text-sm text-steel mt-0.5">{part.option}</p>
              <p className="mt-1 text-xs font-mono font-medium text-steel">Stock No. {part.sku}</p>
            </div>
          </div>

          {part.units.length > 1 && (
            <div className="mt-6">
              <span className="block text-xs font-bold uppercase tracking-wider text-ink/75 mb-2">
                Choose your unit ({part.units.length} available)
              </span>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {part.units.map((u) => {
                  const on = u.tier === selectedTier;
                  return (
                    <button
                      type="button"
                      key={u.tier}
                      onClick={() => setSelectedTier(u.tier)}
                      className={`rounded-2xl p-4 text-left border transition ${
                        on
                          ? "border-gold bg-gold-light/20 shadow-[0_0_0_1px_var(--color-gold)] text-ink"
                          : "border-line bg-white hover:border-ink/30 text-ink"
                      }`}
                    >
                      <div className="flex items-baseline justify-between font-bold text-base">
                        <span>{u.miles ? `${u.miles.toLocaleString()} miles` : "Confirmed at quote"}</span>
                        <span className="text-gold-dark">{formatMoney(u.price)}</span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-steel">
                        <span>{u.warranty}</span>
                        <span className="font-semibold uppercase tracking-wider text-[10px] text-ink/60">{u.label}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 sm:col-span-2">
              <span className="flex items-baseline gap-2 text-xs font-bold uppercase tracking-wider text-ink/75">
                VIN Number
                <span className="text-[11px] font-normal normal-case text-steel">(Optional — verified before delivery)</span>
              </span>
              <input
                name="vin"
                defaultValue={initialVin}
                maxLength={17}
                placeholder="17-Digit Vehicle Identification Number"
                className={`field font-mono uppercase tracking-wider placeholder:font-sans placeholder:normal-case${badFor("vin")}`}
              />
              {errFor("vin")}
              <p className="text-xs text-steel leading-relaxed">
                No VIN handy? Leave it blank. We&apos;ll confirm your VIN on our confirmation call before anything is charged or shipped.
              </p>
            </label>

            <label className="grid gap-1.5 sm:col-span-2">
              <span className="flex items-baseline gap-2 text-xs font-bold uppercase tracking-wider text-ink/75">
                Agent Name or Extension
                <span className="text-[11px] font-normal normal-case text-steel">(Optional)</span>
              </span>
              <input
                name="agentName"
                defaultValue={part.agent || ""}
                placeholder="e.g. Adam / Sales Specialist"
                className="field"
              />
            </label>
          </div>
        </section>

        {/* Step 2: Shipping address */}
        <section className="rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
          <div className="flex items-start gap-4">
            <span className="font-serif grid size-11 shrink-0 place-items-center rounded-full bg-ink text-xl font-bold text-gold-light">
              2
            </span>
            <div>
              <p className="eyebrow text-gold-dark">Step 2</p>
              <h2 className="font-serif text-[1.85rem] leading-tight text-ink">Shipping Address</h2>
              <p className="mt-0.5 text-sm text-steel">Where should the freight truck deliver?</p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 sm:col-span-1">
              <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                Full Name <span className="text-bad">*</span>
              </span>
              <input
                name="shipping.name"
                required
                autoComplete="name"
                placeholder="First & last name"
                className={`field${badFor("shipping.name")}`}
              />
              {errFor("shipping.name")}
            </label>

            <label className="grid gap-1.5 sm:col-span-1">
              <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                Contact Phone <span className="text-bad">*</span>
              </span>
              <input
                name="shipping.phone"
                required
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(555) 555-5555"
                className={`field${badFor("shipping.phone")}`}
              />
              {errFor("shipping.phone")}
            </label>

            <label className="grid gap-1.5 sm:col-span-2">
              <span className="flex items-baseline gap-2 text-xs font-bold uppercase tracking-wider text-ink/75">
                Email
                <span className="text-[11px] font-normal normal-case text-steel">(Optional — for order confirmation)</span>
              </span>
              <input
                name="shipping.email"
                type="email"
                autoComplete="email"
                placeholder="john@example.com"
                className="field"
              />
            </label>

            <div className="sm:col-span-2">
              <span className="block text-xs font-bold uppercase tracking-wider text-ink/75 mb-2">
                Address Type <span className="text-bad">*</span>
              </span>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setAddressType("commercial")}
                  className={`rounded-2xl p-4 text-left border transition ${
                    addressType === "commercial"
                      ? "border-gold bg-gold-light/20 shadow-[0_0_0_1px_var(--color-gold)] text-ink"
                      : "border-line bg-white hover:border-ink/30 text-ink"
                  }`}
                >
                  <div className="flex items-baseline justify-between font-bold text-sm">
                    <span>Commercial / Repair Shop</span>
                    <span className="text-ok font-bold">Free</span>
                  </div>
                  <span className="mt-1 block text-xs text-steel">Free freight in the lower 48 states</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddressType("residential")}
                  className={`rounded-2xl p-4 text-left border transition ${
                    addressType === "residential"
                      ? "border-gold bg-gold-light/20 shadow-[0_0_0_1px_var(--color-gold)] text-ink"
                      : "border-line bg-white hover:border-ink/30 text-ink"
                  }`}
                >
                  <div className="flex items-baseline justify-between font-bold text-sm">
                    <span>Residential</span>
                    <span className="text-steel font-bold">Quoted</span>
                  </div>
                  <span className="mt-1 block text-xs text-steel">Delivery cost texted to you first</span>
                </button>
              </div>
            </div>

            {addressType === "commercial" && (
              <label className="grid gap-1.5 sm:col-span-2">
                <span className="flex items-baseline gap-2 text-xs font-bold uppercase tracking-wider text-ink/75">
                  Shop / Business Name
                  <span className="text-[11px] font-normal normal-case text-steel">(Optional)</span>
                </span>
                <input
                  name="shipping.shopName"
                  placeholder="e.g. Apex Auto Care"
                  className="field"
                />
              </label>
            )}

            <label className="grid gap-1.5 sm:col-span-2">
              <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                Street Address <span className="text-bad">*</span>
              </span>
              <input
                name="shipping.street"
                required
                autoComplete="shipping street-address"
                placeholder="123 Main St, Suite or Unit #"
                className={`field${badFor("shipping.street")}`}
              />
              {errFor("shipping.street")}
            </label>

            <label className="grid gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                City <span className="text-bad">*</span>
              </span>
              <input
                name="shipping.city"
                required
                autoComplete="shipping address-level2"
                placeholder="City"
                className={`field${badFor("shipping.city")}`}
              />
              {errFor("shipping.city")}
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                  State <span className="text-bad">*</span>
                </span>
                <select
                  name="shipping.state"
                  required
                  defaultValue=""
                  className={`field${badFor("shipping.state")}`}
                >
                  <option value="" disabled>State</option>
                  {STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                {errFor("shipping.state")}
              </label>

              <label className="grid gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                  ZIP Code <span className="text-bad">*</span>
                </span>
                <input
                  name="shipping.zip"
                  required
                  maxLength={10}
                  inputMode="numeric"
                  autoComplete="shipping postal-code"
                  placeholder="ZIP"
                  className={`field font-mono${badFor("shipping.zip")}`}
                />
                {errFor("shipping.zip")}
              </label>
            </div>

            <label className="grid gap-1.5 sm:col-span-2">
              <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                Liftgate Needed?
              </span>
              <select
                name="shipping.liftgate"
                key={addressType}
                defaultValue={addressType === "residential" ? "yes" : "no"}
                className="field"
              >
                <option value="yes">Yes — recommended for homes &amp; shops without loading dock</option>
                <option value="no">No — forklift or loading dock on site</option>
              </select>
            </label>
          </div>
        </section>

        {/* Step 3: Billing address */}
        <section className="rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
          <div className="flex items-start gap-4">
            <span className="font-serif grid size-11 shrink-0 place-items-center rounded-full bg-ink text-xl font-bold text-gold-light">
              3
            </span>
            <div>
              <p className="eyebrow text-gold-dark">Step 3</p>
              <h2 className="font-serif text-[1.85rem] leading-tight text-ink">Billing Address</h2>
              <p className="mt-0.5 text-sm text-steel">The address registered with your payment card issuer.</p>
            </div>
          </div>

          <div className="mt-6">
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-sand/30 px-4 py-3.5 text-sm font-semibold text-ink">
              <input
                type="checkbox"
                checked={billingSame}
                onChange={(e) => setBillingSame(e.target.checked)}
                className="size-4 rounded accent-gold"
              />
              Same as shipping address
            </label>

            {!billingSame && (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 sm:col-span-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                    Billing Full Name <span className="text-bad">*</span>
                  </span>
                  <input
                    name="billing.name"
                    required
                    placeholder="Name as on card"
                    className={`field${badFor("billing.name")}`}
                  />
                  {errFor("billing.name")}
                </label>

                <label className="grid gap-1.5 sm:col-span-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                    Billing Street Address <span className="text-bad">*</span>
                  </span>
                  <input
                    name="billing.street"
                    required
                    placeholder="123 Billing Rd"
                    className={`field${badFor("billing.street")}`}
                  />
                  {errFor("billing.street")}
                </label>

                <label className="grid gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                    City <span className="text-bad">*</span>
                  </span>
                  <input
                    name="billing.city"
                    required
                    placeholder="City"
                    className={`field${badFor("billing.city")}`}
                  />
                  {errFor("billing.city")}
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="grid gap-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                      State <span className="text-bad">*</span>
                    </span>
                    <select
                      name="billing.state"
                      required
                      defaultValue=""
                      className={`field${badFor("billing.state")}`}
                    >
                      <option value="" disabled>State</option>
                      {STATES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    {errFor("billing.state")}
                  </label>

                  <label className="grid gap-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                      ZIP Code <span className="text-bad">*</span>
                    </span>
                    <input
                      name="billing.zip"
                      required
                      maxLength={10}
                      inputMode="numeric"
                      placeholder="ZIP"
                      className={`field font-mono${badFor("billing.zip")}`}
                    />
                    {errFor("billing.zip")}
                  </label>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Step 4: Payment details */}
        <section className="rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
          <div className="flex items-start gap-4">
            <span className="font-serif grid size-11 shrink-0 place-items-center rounded-full bg-ink text-xl font-bold text-gold-light">
              4
            </span>
            <div>
              <p className="eyebrow text-gold-dark">Step 4</p>
              <h2 className="font-serif text-[1.85rem] leading-tight text-ink">Payment Details</h2>
              <p className="mt-0.5 text-sm text-steel">Processed directly by our authorized order desk once fitment is confirmed.</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {(["Visa", "Mastercard", "Amex", "Discover"] as const).map((m) => {
              const active = cardBrand === m;
              return (
                <span
                  key={m}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all duration-200 border ${
                    active
                      ? "bg-ink text-gold-light border-ink shadow-sm scale-105"
                      : cardBrand
                      ? "bg-sand/30 text-steel border-line opacity-50"
                      : "bg-white text-ink border-line"
                  }`}
                >
                  {m}
                </span>
              );
            })}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                Name on Card <span className="text-bad">*</span>
              </span>
              <input
                name="cardName"
                required
                autoComplete="off"
                placeholder="Cardholder Name as on card"
                className={`field${badFor("cardName")}`}
              />
              {errFor("cardName")}
            </label>

            <label className="grid gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                Card Number <span className="text-bad">*</span>
              </span>
              <input
                name="cardNumber"
                required
                inputMode="numeric"
                autoComplete="off"
                placeholder="1234 5678 9012 3456"
                value={cardNumber}
                onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                className={`field font-mono${badFor("cardNumber")}`}
              />
              {errFor("cardNumber")}
            </label>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3">
            <label className="grid gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                Exp Month <span className="text-bad">*</span>
              </span>
              <input
                name="expMonth"
                required
                maxLength={2}
                inputMode="numeric"
                placeholder="MM"
                className={`field font-mono text-center${badFor("expMonth")}`}
              />
              {errFor("expMonth")}
            </label>

            <label className="grid gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                Exp Year <span className="text-bad">*</span>
              </span>
              <input
                name="expYear"
                required
                maxLength={4}
                inputMode="numeric"
                placeholder="YYYY"
                className={`field font-mono text-center${badFor("expYear")}`}
              />
              {errFor("expYear")}
            </label>

            <label className="grid gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-ink/75">
                CVV <span className="text-bad">*</span>
              </span>
              <input
                name="cvv"
                required
                maxLength={4}
                type="password"
                inputMode="numeric"
                placeholder={cardBrand === "Amex" ? "4 digits" : "3-4 digits"}
                className={`field font-mono text-center${badFor("cvv")}`}
              />
              {errFor("cvv")}
            </label>
          </div>

          {/* 256-bit TLS reassurance badge */}
          <div className="mt-5 flex gap-4 rounded-2xl border border-line bg-sand/40 p-5">
            <ShieldIcon className="mt-0.5 size-5 shrink-0 text-gold-dark" />
            <div className="text-sm text-steel leading-relaxed">
              <b className="block text-ink font-semibold">Encrypted 256-bit TLS submission</b>
              Your payment card details are encrypted and transmitted securely. Your card is processed directly by our authorized order desk only after fitment is confirmed against your VIN.
            </div>
          </div>

          <label className="mt-5 grid gap-1.5">
            <span className="flex items-baseline gap-2 text-xs font-bold uppercase tracking-wider text-ink/75">
              Additional Message or Special Instructions
              <span className="text-[11px] font-normal normal-case text-steel">(Optional)</span>
            </span>
            <textarea
              name="notes"
              rows={3}
              placeholder="Delivery hours, gate codes, mechanic contact, questions…"
              className="w-full rounded-lg border border-line bg-white p-3.5 text-[15px] text-ink outline-none transition placeholder:text-steel/70 focus:border-gold focus:ring-4 focus:ring-gold/15"
            />
          </label>
        </section>
      </div>

      {/* Right Column: Sticky Order Summary on desktop */}
      <aside className="min-w-0">
        <div className="grid gap-5 lg:sticky lg:top-[8.5rem]">
          <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-card">
            <div className="border-b border-line p-6 bg-sand/30">
              <p className="eyebrow text-gold-dark">Order summary</p>
              <p className="mt-1.5 font-semibold text-ink leading-snug">{part.title}</p>
              <p className="text-sm text-steel mt-0.5">
                {unit.miles ? `${unit.miles.toLocaleString()} miles · ` : ""}
                {unit.warranty}
              </p>
            </div>

            <dl className="grid gap-3 p-6 text-sm">
              <div className="flex justify-between">
                <dt className="text-steel">Part price</dt>
                <dd className="font-semibold text-ink">{formatMoney(unit.price)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-steel">Freight</dt>
                <dd className="font-semibold">
                  {addressType === "commercial" ? (
                    <span className="text-ok">Free (lower 48)</span>
                  ) : (
                    <span className="text-steel">Quoted by phone</span>
                  )}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-steel">Warranty</dt>
                <dd className="font-semibold text-ink">Included</dd>
              </div>
              <div className="mt-2 flex items-baseline justify-between border-t border-line pt-4">
                <dt className="text-base font-bold text-ink">Total</dt>
                <dd className="font-display text-[2.2rem] font-extrabold text-gold-dark leading-none">
                  {formatMoney(unit.price)}
                </dd>
              </div>
              {addressType === "residential" && (
                <p className="text-xs text-steel">Plus residential delivery, confirmed before anything is charged.</p>
              )}
            </dl>

            <div className="border-t border-line p-6 bg-sand/15">
              <label className={`flex items-start gap-3 cursor-pointer text-[13px] leading-relaxed text-steel ${issues.agree ? "rounded-xl ring-2 ring-bad/60 p-2 -m-2" : ""}`}>
                <input
                  name="agree"
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => setAgree(e.target.checked)}
                  className="mt-0.5 size-4 shrink-0 rounded accent-gold"
                />
                <span>
                  I agree to the{" "}
                  <Link href="/terms" target="_blank" className="font-semibold text-ink underline decoration-gold underline-offset-2">
                    terms and conditions
                  </Link>
                  ,{" "}
                  <Link href="/shipping-returns" target="_blank" className="font-semibold text-ink underline decoration-gold underline-offset-2">
                    shipping &amp; return
                  </Link>
                  {" "}and{" "}
                  <Link href="/warranty" target="_blank" className="font-semibold text-ink underline decoration-gold underline-offset-2">
                    warranty
                  </Link> policies.
                  I understand fitment is verified against my VIN before shipping.
                </span>
              </label>

              {error && (
                <p className="mt-4 rounded-xl border border-bad/20 bg-bad/5 p-3.5 text-sm font-medium text-bad">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-gold mt-5 !h-13 w-full text-[16px] font-bold shadow-lift hover:brightness-105 active:translate-y-px transition"
              >
                {submitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="size-4 animate-spin rounded-full border-2 border-ink border-t-transparent" />
                    Placing your order…
                  </span>
                ) : (
                  `Place order · ${formatMoney(unit.price)}`
                )}
              </button>
              <p className="mt-3 text-center text-xs text-steel">
                Nothing is charged until our order desk confirms fitment.
              </p>
            </div>
          </div>

          {/* Trust checklist card */}
          <ul className="grid gap-3.5 rounded-3xl border border-line bg-white p-6 text-sm shadow-card">
            <li className="flex gap-3">
              <ShieldIcon className="mt-0.5 size-5 shrink-0 text-gold-dark" />
              <div>
                <b className="block text-ink">{BUSINESS.warrantyAdj} warranty</b>
                <span className="text-steel">Free pickup and replacement if defective.</span>
              </div>
            </li>
            <li className="flex gap-3">
              <TruckIcon className="mt-0.5 size-5 shrink-0 text-gold-dark" />
              <div>
                <b className="block text-ink">Tracked freight</b>
                <span className="text-steel">Usually delivered in {BUSINESS.deliveryDays}.</span>
              </div>
            </li>
            <li className="flex gap-3">
              <PhoneIcon className="mt-0.5 size-5 shrink-0 text-gold-dark" />
              <div>
                <b className="block text-ink">{BUSINESS.phoneDisplay}</b>
                <span className="text-steel">{BUSINESS.hours}</span>
              </div>
            </li>
          </ul>
        </div>
      </aside>
    </form>
  );
}
