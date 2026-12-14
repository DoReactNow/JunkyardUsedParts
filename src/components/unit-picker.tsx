"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BUSINESS, TEL_HREF, smsWithBody, type Delivery } from "@/lib/business";
import type { UnitOption } from "@/lib/unit-options";
import { CheckIcon, ChatIcon, PhoneIcon, ShieldIcon, TruckIcon } from "./icons";

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
const num = "font-display font-bold tabular-nums tracking-tight";

/** The priced units for a part, with a buy bar that follows once the main button scrolls away. */
export function UnitPicker({
  name,
  spec,
  options,
  unitRef,
  checkout,
  delivery,
}: {
  name: string;
  spec: string;
  options: UnitOption[];
  unitRef: string;
  checkout: Record<string, string>; // the server works out the price from these and the tier
  delivery: string;
}) {
  const [tier, setTier] = useState(options[0].tier);
  const [dest, setDest] = useState<Delivery>("shop");
  const [stuck, setStuck] = useState(false);
  const buy = useRef<HTMLDivElement>(null);
  const unit = options.find((o) => o.tier === tier) ?? options[0];
  const miles = unit.miles ? `${unit.miles.toLocaleString()} miles` : "Mileage on request";
  const sms = `Hi, I'm interested in Stock No. ${unitRef}: ${name}${spec ? `, ${spec}` : ""}, ${miles} at ${usd(unit.price)}, ${dest === "home" ? "home delivery to ZIP:" : "delivery to my repair shop."} My VIN is: `;

  const checkoutParams = new URLSearchParams({
    ...checkout,
    tier: String(unit.tier),
    delivery: dest,
  });
  const buyHref = `/checkout?${checkoutParams.toString()}`;

  useEffect(() => {
    const el = buy.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      const on = !e.isIntersecting && e.boundingClientRect.top < 0;
      setStuck(on);
      // the buy bar takes the bottom of the screen; the call/text dock steps aside (see globals.css)
      document.body.toggleAttribute("data-buybar", on);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      document.body.removeAttribute("data-buybar");
    };
  }, []);

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[13px] font-bold uppercase tracking-[0.14em]">{options.length > 1 ? "Choose mileage & price" : "Mileage & price"}</h2>
        <span className="text-[12.5px] text-steel">Stock No. <b className="font-semibold text-ink">{unitRef}</b></span>
      </div>
      <p className="mt-1.5 text-[12.5px] leading-snug text-steel">
        {options.length > 1 ? "Options come from our own yard and our supplier network. " : ""}We confirm the exact unit against your VIN before it ships. Want photos of it first? Text us before you pay.
      </p>
      <div className="mt-3 grid gap-2.5" role="radiogroup" aria-label="Choose mileage and price">
        {options.map((o) => {
          const on = o.tier === tier;
          return (
            <button
              key={o.tier}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setTier(o.tier)}
              className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                on
                  ? "border-gold bg-gold-light/20 shadow-[0_0_0_1px_var(--color-gold)] text-ink"
                  : "border-line bg-white hover:border-ink/30 text-ink"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={`grid size-5 shrink-0 place-items-center rounded-full border ${on ? "border-gold bg-ink text-gold-light" : "border-line bg-sand/30"}`}>
                  {on && <CheckIcon className="size-3" />}
                </span>
                <div className="min-w-0">
                  <span className="block font-semibold text-[14px] leading-tight">
                    {o.miles ? `${o.miles.toLocaleString()} miles` : "Mileage on request"}
                  </span>
                  <span className="mt-0.5 block text-[12px] text-steel">
                    {BUSINESS.warrantyAdj} warranty{o.label && <> · <b className={on ? "text-gold-dark" : "text-steel"}>{o.label}</b></>}
                  </span>
                </div>
              </div>
              <span className={`${num} text-[1.4rem] font-bold shrink-0 text-ink`}>{usd(o.price)}</span>
            </button>
          );
        })}
      </div>

      <fieldset className="mt-4">
        <legend className="text-[12px] font-bold uppercase tracking-[0.12em] text-steel">Deliver to</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {([
            ["shop", "Repair shop", "Free", "Free freight to shop"],
            ["home", "Home", "By quote", "Quoted by phone/text"],
          ] as const).map(([value, title, cost, text]) => (
            <label
              key={value}
              className={`cursor-pointer rounded-xl border p-3 transition text-left ${
                dest === value
                  ? "border-gold bg-gold-light/20 shadow-[0_0_0_1px_var(--color-gold)]"
                  : "border-line bg-white hover:border-ink/30"
              }`}
            >
              <input type="radio" name="deliver-to" value={value} checked={dest === value} onChange={() => setDest(value)} className="sr-only" />
              <div className="flex items-baseline justify-between gap-1 text-[13px] font-semibold text-ink">
                <span>{title}</span>
                <span className={value === "shop" ? "text-ok text-xs" : "text-steel text-xs"}>{cost}</span>
              </div>
              <span className="mt-0.5 block text-[11px] text-steel truncate">{text}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <dl className="mt-4 grid gap-2 text-xs text-steel">
        <div className="flex items-center gap-2">
          <TruckIcon className="size-4 shrink-0 text-gold-dark" />
          <span><b>Estimated delivery:</b> {delivery} (usually {BUSINESS.deliveryDays})</span>
        </div>
        <div className="flex items-center gap-2">
          <ShieldIcon className="size-4 shrink-0 text-gold-dark" />
          <span><b>{BUSINESS.warrantyAdj} warranty included</b> ({BUSINESS.replacementDays}-day replacement)</span>
        </div>
      </dl>

      <div ref={buy} className="mt-5">
        <Link
          href={buyHref}
          className="btn-gold !h-[54px] w-full justify-between !px-5 text-[16px] font-bold flex items-center shadow-lift hover:brightness-105 active:translate-y-px transition"
        >
          <span>Buy this unit</span>
          <span className={`${num} text-[1.35rem]`}>{usd(unit.price)} →</span>
        </Link>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <a href={smsWithBody(sms)} className="btn-dark !h-10 !text-xs px-2"><ChatIcon className="size-3.5" /> Text us</a>
        <a href={TEL_HREF} className="btn-ghost !h-10 !text-xs px-2"><PhoneIcon className="size-3.5" /> Call us</a>
      </div>

      <div aria-hidden={!stuck} className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink/95 text-white backdrop-blur transition-transform duration-300 ${stuck ? "translate-y-0" : "invisible translate-y-full"}`}>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-6">
          <div className="min-w-0">
            <div className="truncate text-[14px] font-semibold">{name}</div>
            <div className="truncate text-[12.5px] text-white/60">Stock No. {unitRef} · {miles} · {BUSINESS.warrantyAdj} warranty</div>
          </div>
          <Link
            href={buyHref}
            tabIndex={stuck ? 0 : -1}
            className="btn-gold !h-11 shrink-0 text-[15px] flex items-center"
          >
            Buy <span className={`${num} ml-0.5`}>{usd(unit.price)}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
