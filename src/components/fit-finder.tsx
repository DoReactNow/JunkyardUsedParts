"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Picker } from "./picker";
import { smsWithBody } from "@/lib/business";
import { track } from "@/lib/track";

type Spec = { spec: string; slug: string; price: number };
const money = (n: number) => `$${n.toLocaleString("en-US")}`;

async function load<T>(q: Record<string, string>): Promise<T> {
  const r = await fetch(`/api/fit?${new URLSearchParams(q)}`);
  return r.ok ? r.json() : ([] as T);
}

/** "Find your exact part": pick the vehicle and go straight to the matching listing. */
export function FitFinder({ defaultType = "Engine", dark = false }: { defaultType?: "Engine" | "Transmission"; dark?: boolean }) {
  const router = useRouter();
  const [type, setType] = useState<"Engine" | "Transmission">(defaultType);
  const [years, setYears] = useState<string[]>([]);
  const [makes, setMakes] = useState<string[]>([]);
  const [models, setModels] = useState<string[]>([]);
  const [specs, setSpecs] = useState<Spec[]>([]);
  const [year, setYear] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [slug, setSlug] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    load<string[]>({ type }).then((y) => live && setYears(y));
    return () => {
      live = false;
    };
  }, [type]);

  function pickType(t: "Engine" | "Transmission") {
    setType(t);
    setYear(""); setMake(""); setModel(""); setSlug("");
    setMakes([]); setModels([]); setSpecs([]);
  }
  async function pickYear(y: string) {
    setYear(y); setMake(""); setModel(""); setSlug(""); setModels([]); setSpecs([]);
    setMakes(await load<string[]>({ type, year: y }));
  }
  async function pickMake(m: string) {
    setMake(m); setModel(""); setSlug(""); setSpecs([]);
    setModels(await load<string[]>({ type, year, make: m }));
  }
  async function pickModel(m: string) {
    setModel(m); setSlug("");
    const s = await load<Spec[]>({ type, year, make, model: m });
    setSpecs(s);
    if (s.length === 1) setSlug(s[0].slug);
  }
  function go() {
    if (!slug) return;
    setBusy(true);
    track("search", { meta: { year, make, model, partType: type } });
    router.push(`/parts/${slug}`);
  }

  const tab = (t: "Engine" | "Transmission", label: string) => (
    <button
      type="button"
      onClick={() => pickType(t)}
      className={`h-11 flex-1 rounded-lg text-[14.5px] font-bold transition ${type === t ? "bg-ink text-white shadow" : "text-ink/70 hover:text-ink"}`}
      aria-pressed={type === t}
    >
      {label}
    </button>
  );

  return (
    <div className={`rounded-2xl ${dark ? "" : "border border-line bg-white p-5 shadow-lift sm:p-6"}`}>
      <div className="headline text-[26px] leading-none text-ink">Find Your Exact Part</div>
      <p className="mt-1.5 text-[14px] text-steel">Pick your vehicle. We&apos;ll take you straight to the right unit.</p>
      <div className="mt-4 flex gap-1 rounded-xl bg-sand p-1">
        {tab("Engine", "Used Engine")}
        {tab("Transmission", "Used Transmission")}
      </div>
      <div className="mt-4 grid gap-3">
        <Picker label="Year" placeholder="Select year" value={year} options={years.map((y) => ({ value: y, label: y }))} onChange={pickYear} />
        <Picker label="Make" placeholder={year ? "Select make" : "Select year first"} value={make} disabled={!year} autoOpen={!!year && !make} options={makes.map((m) => ({ value: m, label: m }))} onChange={pickMake} />
        <Picker label="Model" placeholder={make ? "Select model" : "Select make first"} value={model} disabled={!make} autoOpen={!!make && !model} options={models.map((m) => ({ value: m, label: m }))} onChange={pickModel} />
        <Picker
          label={type === "Engine" ? "Engine / spec" : "Transmission / spec"}
          placeholder={model ? "Select spec" : "Select model first"}
          value={slug}
          disabled={!model || !specs.length}
          autoOpen={!!model && specs.length > 1 && !slug}
          options={specs.map((s) => ({ value: s.slug, label: `${s.spec} · ${s.price > 0 ? `from ${money(s.price)}` : "call for price"}` }))}
          onChange={setSlug}
        />
      </div>
      <button type="button" onClick={go} disabled={!slug || busy} className="btn-gold mt-4 !h-[52px] w-full text-[16px]">
        {busy ? "Opening…" : "Find My Part →"}
      </button>
      <a
        href={smsWithBody("Hi, I can't find my vehicle on the website. My VIN is: ")}
        className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-sky px-3 py-2.5 text-[13.5px] text-ink/80 transition hover:text-ink"
      >
        Don&apos;t see your vehicle? <b className="font-bold text-gold-dark">Text us your VIN</b>
      </a>
    </div>
  );
}
