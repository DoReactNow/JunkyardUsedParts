"use client";

import { useState } from "react";
import { BUSINESS, smsWithBody } from "@/lib/business";
import { CONSENT_TEXT } from "@/lib/consent";
import { readAttribution } from "@/lib/attribution";
import { track } from "@/lib/track";
import { CheckIcon, ChatIcon } from "./icons";

type Pref = "text" | "call" | "email";

/**
 * "Get a firm, delivered price" in three short steps (VIN → name & phone → how to reach you).
 * Posts to /api/leads like the other forms, so it lands in the inbox with the same follow-ups.
 */
export function QuoteStepper({ title, unitRef, partSlug, partType }: { title: string; unitRef: string; partSlug?: string; partType: string }) {
  const [step, setStep] = useState(1);
  const [vin, setVin] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [pref, setPref] = useState<Pref>("text");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  function next(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (step === 1) {
      track("quote_start", { ref: unitRef });
      setStep(2);
    } else if (step === 2) {
      if (!name.trim()) return setError("Please enter your name.");
      if (phone.replace(/\D/g, "").length < 10) return setError("Please enter a 10-digit mobile number.");
      setStep(3);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!consent) return setError("Please tick the box so we're allowed to text you your quote.");
    setState("sending");
    const params = new URLSearchParams(window.location.search);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          email: email || undefined,
          vinOrVehicle: vin.trim() || undefined,
          partType,
          notes: `Firm delivered price requested for ${title} (Stock No. ${unitRef}). Preferred contact: ${pref}.`,
          smsConsent: true,
          partSlug,
          stockNo: unitRef,
          sourcePage: window.location.pathname,
          gclid: params.get("gclid") || undefined,
          source: readAttribution("part-page:quote-stepper"),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Something went wrong");
      setState("done");
    } catch (err) {
      setState("idle");
      setError(err instanceof Error ? err.message : "Something went wrong. Please text or call us.");
    }
  }

  if (state === "done") {
    return (
      <div className="rounded-2xl border border-ok/30 bg-ok/5 p-5 text-center">
        <span className="mx-auto grid size-11 place-items-center rounded-full bg-ok text-white"><CheckIcon className="size-5" /></span>
        <div className="mt-3 text-[17px] font-bold">Got it, {name.split(" ")[0] || "thanks"}!</div>
        <p className="mt-1 text-[14px] text-steel">A specialist is checking fitment now and will {pref === "call" ? "call" : pref === "email" ? "email" : "text"} you a firm, delivered price shortly.</p>
      </div>
    );
  }

  const dots = (
    <div className="flex items-center gap-1.5" aria-hidden>
      {[1, 2, 3].map((n) => (
        <span key={n} className={`h-1.5 rounded-full transition-all ${n === step ? "w-6 bg-gold" : n < step ? "w-3 bg-ok" : "w-3 bg-line"}`} />
      ))}
    </div>
  );

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[12px] font-bold uppercase tracking-[0.14em] text-gold-dark">Manual quote · three quick steps</div>
          <div className="headline mt-1 text-[24px] leading-none">Get a firm, delivered price</div>
        </div>
        {dots}
      </div>
      <p className="mt-1.5 text-[12.5px] text-steel">{title} · Stock No. {unitRef}</p>

      {step === 1 && (
        <form onSubmit={next} className="mt-4">
          <label className="text-[13px] font-semibold">Step 1 of 3 · Your VIN</label>
          <input
            value={vin}
            onChange={(e) => setVin(e.target.value.toUpperCase())}
            maxLength={17}
            spellCheck={false}
            autoCapitalize="characters"
            placeholder="17-character VIN"
            className="field mt-1.5 font-mono tracking-wider"
          />
          <p className="mt-1.5 text-[12px] text-steel">Base of the windshield (driver&apos;s side) or the door-jamb sticker. It pins the engine code, drivetrain and year split, which is how we guarantee fit.</p>
          <div className="mt-3 flex items-center gap-3">
            <button className="btn-dark !h-11 flex-1">Continue →</button>
            <button type="button" onClick={() => { setVin(""); setStep(2); track("quote_start", { ref: unitRef }); }} className="text-[13px] font-semibold text-steel hover:text-ink">No VIN handy? Skip</button>
          </div>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={next} className="mt-4 grid gap-3">
          <label className="text-[13px] font-semibold">Step 2 of 3 · Where do we text your quote?</label>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Full name" className="field" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" placeholder="Mobile number (we text this number)" className="field" />
          {error && <p className="text-[13px] font-medium text-bad">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(1)} className="btn-ghost !h-11">Back</button>
            <button className="btn-dark !h-11 flex-1">Continue →</button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={submit} className="mt-4 grid gap-3">
          <label className="text-[13px] font-semibold">Step 3 of 3 · How should we reach you?</label>
          <div className="grid grid-cols-3 gap-2">
            {(["text", "call", "email"] as Pref[]).map((p) => (
              <button key={p} type="button" onClick={() => setPref(p)} aria-pressed={pref === p} className={`h-10 rounded-lg border text-[13.5px] font-semibold capitalize transition ${pref === p ? "border-gold bg-gold/10 text-gold-dark" : "border-line bg-white hover:border-ink/30"}`}>
                {p === "text" ? "Text me" : p === "call" ? "Call me" : "Email me"}
              </button>
            ))}
          </div>
          {pref === "email" && <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" placeholder="Email address" className="field" required />}
          <label className="flex items-start gap-2.5 text-[11.5px] leading-snug text-steel">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--color-gold)]" />
            <span>{CONSENT_TEXT}</span>
          </label>
          {error && <p className="text-[13px] font-medium text-bad">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(2)} className="btn-ghost !h-11">Back</button>
            <button disabled={state === "sending"} className="btn-gold !h-11 flex-1">{state === "sending" ? "Sending…" : "Get my firm price"}</button>
          </div>
        </form>
      )}

      <a href={smsWithBody(`Hi, I'd like a firm delivered price for Stock No. ${unitRef}: ${title}. My VIN is: `)} className="mt-3 flex items-center justify-center gap-2 text-[13px] font-semibold text-steel hover:text-ink">
        <ChatIcon className="size-3.5 text-gold-dark" /> Faster: text {BUSINESS.smsDisplay}
      </a>
    </div>
  );
}
