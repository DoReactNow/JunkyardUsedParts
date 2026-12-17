import Link from "next/link";
import { BUSINESS, TEL_HREF, smsWithBody } from "@/lib/business";
import { money, partUrl } from "@/lib/inventory";
import { codeName, codePath, codesFor } from "@/lib/codes";
import { groupStats, homeSummary } from "@/lib/collections";
import { partImages } from "@/components/part-card";
import { PageShell } from "@/components/site-chrome";
import { FitFinder } from "@/components/fit-finder";
import { QuoteForm } from "@/components/quote-form";
import { Reveal } from "@/components/reveal";
import { VinBar } from "@/components/vin-bar";
import { CameraIcon, ChatIcon, PhoneIcon, ReturnIcon, SearchIcon, ShieldIcon, TruckIcon } from "@/components/icons";

export const dynamic = "force-dynamic"; // reads the database; nothing to prerender at build time

const PROCESS = [
  { t: "VIN verification", d: "Your VIN is checked against the unit's engine code, drivetrain and options before we confirm the order." },
  { t: "Final inspection", d: "Engines are tested for compression and transmissions for shift quality. Both are checked for leaks, cracks and missing parts." },
  { t: "Clean & photograph", d: "We wash it down and photograph the exact unit. Ask and we text you the photos before it ships." },
  { t: "Palletize & strap", d: "Strapped and wrapped on a pallet so it arrives the way it left." },
  { t: "Ship & track", d: `Freight to your repair shop is free. Tracking is texted to you, usually ${BUSINESS.deliveryDays} door to door.` },
];

const FAQ = [
  { q: "How do I know the part fits my vehicle?", a: "Send us your VIN when you order (or before, by text). We check it against the unit's engine code, drivetrain and options before anything ships. If it doesn't match, we don't ship it." },
  { q: "What warranty comes with a used engine or transmission?", a: `Every used unit carries a ${BUSINESS.warrantyAdj} parts warranty, in writing. If it's defective, we replace it or refund you. See the warranty page for the details.` },
  { q: "Is shipping really free?", a: `Yes, to a repair shop or business address in the ${BUSINESS.freeDeliveryArea}. Home delivery and Alaska or Hawaii are quoted by text before anything ships.` },
  { q: "Why do some parts have several prices?", a: "Each price is a unit with its own donor mileage, from our yard or our supplier network. Lower mileage costs a little more. Pick the one that suits your budget; every option has the same warranty and free shop shipping." },
  { q: "Can I see the actual part before it ships?", a: "Yes. Ask by text and we send photos of the exact unit on the pallet before it ships." },
  { q: "How fast will it arrive?", a: `Most orders leave within 1–3 business days and arrive in ${BUSINESS.deliveryDays} by freight. You get the tracking number by text.` },
];

export default async function Home() {
  const [{ counts, latest }, groups, engineCodes, transCodes] = await Promise.all([
    homeSummary(),
    groupStats(),
    codesFor("used-engines"),
    codesFor("used-transmissions"),
  ]);
  const total = counts.reduce((n, c) => n + c.count, 0);
  const engines = counts.find((c) => c.partType === "Engine");
  const trans = counts.find((c) => c.partType === "Transmission");
  const engineGroups = groups.filter((g) => g.partType === "Engine" && g.count > 0);
  const transGroups = groups.filter((g) => g.partType === "Transmission" && g.count > 0);
  const fmt = (n: number) => n.toLocaleString("en-US");

  // The FAQ below as FAQPage markup, so search and AI answers can quote it.
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };

  return (
    <PageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      {/* ───────── HERO ───────── */}
      <section className="relative overflow-hidden bg-ink text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/catalog/chevrolet-engine.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" fetchPriority="high" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#0c2b2c_0%,rgb(12_43_44/0.92)_45%,rgb(12_43_44/0.55)_100%)]" />
        <div className="grain pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-14 pt-10 md:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:pb-20 lg:pt-16">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 whitespace-nowrap text-[11px] font-bold uppercase tracking-[0.08em] text-white/80 sm:text-[12px] sm:tracking-[0.18em]">
              <span className="live-dot size-2 rounded-full bg-[#3ecf7a]" /> Live inventory · {fmt(total)} listings
            </div>
            <h1 className="headline mt-5 text-[3rem] leading-[0.95] sm:text-[4.2rem] lg:text-[4.9rem]">
              Used Engines &amp; Transmissions, <span className="text-gold-grad">Matched to Your VIN</span>
            </h1>
            <p className="mt-6 max-w-xl text-[17.5px] leading-relaxed text-white/75">
              Inspected units with the real donor mileage and an upfront price on each. {BUSINESS.warrantyAdj.replace(/^./, (c) => c.toUpperCase())} warranty and free shipping to your repair shop. Real photos of your unit on request.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={smsWithBody("Hi, I need a part. My VIN is: ")} className="btn-gold !h-[54px] !px-7 text-[16px]" data-track="text_click">
                <ChatIcon /> Text your VIN for a free fit check
              </a>
              <a href={TEL_HREF} className="btn-outline-light !h-[54px] !px-6 text-[16px]" data-track="call_click">
                <PhoneIcon /> Call {BUSINESS.phoneDisplay}
              </a>
            </div>
            <ul className="mt-9 grid max-w-xl grid-cols-2 gap-x-6 gap-y-3 text-[14.5px] text-white/80 sm:grid-cols-4">
              {[
                ["VIN", "Verified fitment"],
                ["3 mo", "Parts warranty"],
                ["$0", "Shop shipping"],
                ["1–3 days", "To dispatch"],
              ].map(([k, v]) => (
                <li key={v} className="border-l-2 border-gold pl-3">
                  <div className="headline text-[22px] leading-none text-white">{k}</div>
                  <div className="mt-1 text-[12.5px] text-white/60">{v}</div>
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 text-ink">
            <FitFinder />
          </div>
        </div>
      </section>

      {/* ───────── TRUST STRIP ───────── */}
      <section className="border-b border-line bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-px bg-line md:grid-cols-4">
          {[
            { i: <SearchIcon className="size-5" />, t: "VIN-verified fitment", d: "Checked before it ships" },
            { i: <ShieldIcon className="size-5" />, t: `${BUSINESS.warrantyAdj} warranty`, d: "In writing, on every used unit" },
            { i: <TruckIcon className="size-5" />, t: "Free shop shipping", d: `Anywhere in the ${BUSINESS.freeDeliveryArea}` },
            { i: <CameraIcon className="size-5" />, t: "Photos of your unit", d: "Before it ships, on request" },
          ].map((x) => (
            <div key={x.t} className="flex items-center gap-3.5 bg-white px-4 py-5 md:px-6">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold/10 text-gold-dark">{x.i}</span>
              <span>
                <span className="block text-[15px] font-bold leading-tight">{x.t}</span>
                <span className="block text-[13px] text-steel">{x.d}</span>
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ───────── VIN BAR ───────── */}
      <VinBar />

      {/* ───────── SHOP ENGINES ───────── */}
      <section className="mx-auto max-w-7xl px-4 py-16 md:px-6 md:py-20">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="eyebrow">In stock now · {engines ? fmt(engines.count) : 0} engines</div>
              <h2 className="headline mt-2 text-[2.4rem] leading-[1] sm:text-[3rem]">Shop Used Engines by Make</h2>
            </div>
            <Link href="/used-engines" className="btn-ghost">All used engines →</Link>
          </div>
        </Reveal>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {engineGroups.map((g, i) => (
            <Reveal key={g.slug} delay={i * 60}>
              <GroupCard g={g} />
            </Reveal>
          ))}
          <Reveal delay={engineGroups.length * 60}>
            <Link href="/used-engines/code" className="group flex h-full flex-col justify-between rounded-2xl bg-ink p-7 text-white shadow-card transition hover:-translate-y-1 hover:shadow-lift">
              <div>
                <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-gold-2">Know your engine code?</div>
                <div className="headline mt-3 text-[32px] leading-[1]">Shop by engine code</div>
                <p className="mt-3 text-[14.5px] text-white/65">HEMI, EcoBoost, Vortec, Duramax, Power Stroke, Cummins and {Math.max(engineCodes.length - 6, 0)} more.</p>
              </div>
              <span className="mt-6 inline-flex items-center gap-2 font-bold text-gold-2">Browse engine codes <span className="transition group-hover:translate-x-1">→</span></span>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ───────── ENGINE CODE DIRECTORY ───────── */}
      <section className="bg-white py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <Reveal>
            <div className="max-w-3xl">
              <div className="eyebrow">Popular engine families</div>
              <h2 className="headline mt-2 text-[2.4rem] leading-[1] sm:text-[3rem]">The Engines Customers Ask for Most</h2>
              <p className="mt-3 text-[16px] text-steel">Live counts from our inventory. Tap a family to compare units by mileage and price.</p>
            </div>
          </Reveal>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {engineCodes.slice(0, 16).map((c) => (
              <Link key={c.code} href={codePath("used-engines", c.code)} className="group flex items-center gap-3 rounded-xl border border-line bg-paper p-3 transition hover:border-gold hover:bg-white hover:shadow-card">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={partImages({ make: c.makes[0] ?? "Chevrolet", model: "", partType: "Engine", spec: "", imageUrl: null }).files[0]} alt="" className="size-16 shrink-0 rounded-lg object-cover" loading="lazy" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold leading-tight">{codeName("used-engines", c.code, c.size)}</span>
                  <span className="mt-0.5 block truncate text-[12.5px] text-steel">{c.makes.slice(0, 3).join(" · ")}</span>
                  <span className="mt-1 flex items-center gap-1.5 text-[12.5px] font-semibold text-ok"><span className="size-1.5 rounded-full bg-ok" /> {fmt(c.count)} in stock{c.from > 0 ? <> · from {money(c.from)}</> : null}</span>
                </span>
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line text-sm transition group-hover:border-gold group-hover:bg-gold group-hover:text-white">→</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── BUYER GUIDE ───────── */}
      <section className="relative overflow-hidden bg-ink py-16 text-white md:py-20">
        <div className="grain pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 md:px-6">
          <Reveal>
            <div className="max-w-3xl">
              <div className="text-[12px] font-bold uppercase tracking-[0.2em] text-gold-2">Engine or transmission died?</div>
              <h2 className="headline mt-2 text-[2.4rem] leading-[1] sm:text-[3.2rem]">Read This Before You Buy a Used One — Anywhere</h2>
            </div>
          </Reveal>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              { n: "01", t: "Insist on the real mileage", d: "A real listing tells you the donor vehicle's mileage and prices each unit by it. “Low miles” with no number is a guess." },
              { n: "02", t: "Get the VIN check in writing", d: "Engine codes change mid-year. The seller should confirm fitment against your VIN before you pay, not after it arrives." },
              { n: "03", t: "Read the warranty and the freight terms", d: `Know who pays shipping and what's covered. Ours: ${BUSINESS.warrantyAdj} parts warranty and free freight to your shop.` },
            ].map((x, i) => (
              <Reveal key={x.n} delay={i * 80}>
                <div className="h-full rounded-2xl border border-white/10 bg-white/[0.04] p-7">
                  <div className="headline text-[44px] leading-none text-gold-grad">{x.n}</div>
                  <div className="mt-4 text-[19px] font-bold">{x.t}</div>
                  <p className="mt-2 text-[15px] leading-relaxed text-white/65">{x.d}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            <a href={smsWithBody("Hi, please check fitment for my VIN: ")} className="btn-gold !h-[52px] !px-6"><ChatIcon /> Send my VIN for a free fit check</a>
            <Link href="/get-a-quote" className="btn-outline-light !h-[52px] !px-6">Request a quote online</Link>
          </div>
        </div>
      </section>

      {/* ───────── SHOP TRANSMISSIONS ───────── */}
      <section className="mx-auto max-w-7xl px-4 py-16 md:px-6 md:py-20">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="eyebrow">In stock now · {trans ? fmt(trans.count) : 0} transmissions</div>
              <h2 className="headline mt-2 text-[2.4rem] leading-[1] sm:text-[3rem]">Shop Used Transmissions</h2>
            </div>
            <Link href="/used-transmissions" className="btn-ghost">All used transmissions →</Link>
          </div>
        </Reveal>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {transGroups.slice(0, 5).map((g, i) => (
            <Reveal key={g.slug} delay={i * 60}>
              <GroupCard g={g} />
            </Reveal>
          ))}
          <Reveal delay={300}>
            <div className="flex h-full flex-col rounded-2xl border border-line bg-white p-6 shadow-card">
              <div className="eyebrow">Popular transmission codes</div>
              <div className="mt-4 flex flex-wrap gap-2">
                {transCodes.slice(0, 18).map((c) => (
                  <Link key={c.code} href={codePath("used-transmissions", c.code)} className="rounded-lg border border-line bg-paper px-3 py-1.5 text-[13.5px] font-semibold transition hover:border-gold hover:text-gold-dark">
                    {c.code} <span className="font-normal text-steel">({fmt(c.count)})</span>
                  </Link>
                ))}
              </div>
              <Link href="/used-transmissions/code" className="mt-auto pt-5 text-[14px] font-bold text-gold-dark">All transmission codes →</Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────── JUST LISTED ───────── */}
      {latest.length > 0 && (
        <section className="bg-white py-16 md:py-20">
          <div className="mx-auto max-w-7xl px-4 md:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="eyebrow">Fresh on the lot</div>
                <h2 className="headline mt-2 text-[2.4rem] leading-[1] sm:text-[3rem]">Recently Listed Units</h2>
              </div>
              <Link href="/collections" className="btn-ghost">Browse all collections →</Link>
            </div>
            <div className="no-scrollbar -mx-4 mt-8 flex snap-x gap-4 overflow-x-auto px-4 pb-2">
              {latest.map((p) => {
                const img = partImages(p);
                return (
                  <Link key={p.id} href={partUrl(p)} className="group w-[260px] shrink-0 snap-start overflow-hidden rounded-2xl border border-line bg-paper transition hover:-translate-y-1 hover:shadow-lift">
                    <div className="relative aspect-[4/3] overflow-hidden bg-ink-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.files[0]} alt="" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" loading="lazy" />
                      <span className="absolute left-3 top-3 rounded-md bg-ink/85 px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-white">Used {p.partType}</span>
                    </div>
                    <div className="p-4">
                      <div className="text-[15.5px] font-bold leading-tight">{p.year} {p.make} {p.model}</div>
                      <div className="mt-1 line-clamp-1 text-[12.5px] text-steel">{p.spec}</div>
                      <div className="mt-3 flex items-end justify-between">
                        <span className="headline text-[24px] leading-none">{money(p.price)}</span>
                        {p.mileage ? <span className="text-[12px] text-steel">{fmt(p.mileage)} mi</span> : null}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ───────── PROCESS ───────── */}
      <section className="mx-auto max-w-7xl px-4 py-16 md:px-6 md:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal>
            <div>
              <div className="eyebrow">What happens after you order</div>
              <h2 className="headline mt-2 text-[2.4rem] leading-[1] sm:text-[3rem]">From Donor Vehicle to Your Shop in 5 Steps</h2>
              <p className="mt-4 text-[16px] leading-relaxed text-steel">
                One person handles your order from start to finish and texts you at every step. Questions? Call {BUSINESS.phoneDisplay} or text {BUSINESS.smsDisplay}.
              </p>
              <Link href="/our-process" className="btn-dark mt-6">See our full process</Link>
            </div>
          </Reveal>
          <ol className="grid gap-3">
            {PROCESS.map((s, i) => (
              <Reveal key={s.t} delay={i * 60}>
                <li className="flex gap-4 rounded-2xl border border-line bg-white p-5 shadow-card">
                  <span className="headline grid size-12 shrink-0 place-items-center rounded-xl bg-gold-grad text-[22px] text-white">{i + 1}</span>
                  <span>
                    <span className="block text-[17px] font-bold">{s.t}</span>
                    <span className="mt-1 block text-[14.5px] leading-relaxed text-steel">{s.d}</span>
                  </span>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ───────── COVERAGE ───────── */}
      <section className="relative overflow-hidden bg-gold-grad py-14 text-ink">
        <div className="grain pointer-events-none absolute inset-0 opacity-30" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-4 md:px-6 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <div className="text-[12px] font-bold uppercase tracking-[0.2em] text-ink/70">Nationwide freight</div>
            <h2 className="headline mt-2 text-[2.4rem] leading-[1] sm:text-[3rem]">Free Shipping to Any Repair Shop in the {BUSINESS.freeDeliveryArea.replace(/^./, (c) => c.toUpperCase())}</h2>
            <p className="mt-3 max-w-xl text-[16px] text-ink/80">Palletized, strapped, insured and tracked door to door. Home delivery is available too and quoted by text before it ships.</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              [fmt(total), "Units listed"],
              [BUSINESS.deliveryDays, "Typical delivery"],
              [`${BUSINESS.replacementDays} days`, "Replacement cover"],
            ].map(([k, v]) => (
              <div key={v} className="rounded-2xl bg-white/35 p-4 text-center backdrop-blur">
                <div className="headline text-[28px] leading-none">{k}</div>
                <div className="mt-1.5 text-[12.5px] text-ink/80">{v}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── FAQ + QUOTE ───────── */}
      <section className="mx-auto max-w-7xl px-4 py-16 md:px-6 md:py-20">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="eyebrow">Straight answers</div>
            <h2 className="headline mt-2 text-[2.4rem] leading-[1] sm:text-[3rem]">Frequently Asked Questions</h2>
            <div className="mt-6 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
              {FAQ.map((f) => (
                <details key={f.q} className="group px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-bold [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-sand text-lg leading-none transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-steel">{f.a}</p>
                </details>
              ))}
            </div>
            <Link href="/faq" className="mt-4 inline-block text-[14.5px] font-bold text-gold-dark">More questions answered →</Link>
          </div>
          <div id="quote" className="scroll-mt-40">
            <div className="rounded-2xl border border-line bg-white p-6 shadow-lift sm:p-7">
              <div className="eyebrow">Free quote · reply in minutes</div>
              <h2 className="headline mt-2 text-[2rem] leading-[1]">Get a Firm, Delivered Price</h2>
              <p className="mt-2 text-[14.5px] text-steel">Tell us your VIN or vehicle. A parts specialist texts you the units that fit, with mileage, warranty and price.</p>
              <div className="mt-5">
                <QuoteForm placement="home" />
              </div>
              <div className="mt-5 flex items-center gap-3 rounded-xl bg-sand px-4 py-3 text-[13.5px] text-steel">
                <ReturnIcon className="size-5 shrink-0 text-gold-dark" />
                No VIN handy? Send the year, make, model and engine size. We&apos;ll work from that.
              </div>
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}

function GroupCard({ g }: { g: Awaited<ReturnType<typeof groupStats>>[number] }) {
  return (
    <Link href={`/collections/${g.slug}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="relative aspect-[16/10] overflow-hidden bg-ink-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={g.image} alt={`Used ${g.title}`} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" loading="lazy" />
        {g.badge && <span className="absolute right-3 top-3 rounded-md bg-gold px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-ink">{g.badge}</span>}
        <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-ink/85 px-3 py-1.5 text-[13px] font-semibold text-white backdrop-blur">
          <span className="live-dot size-2 rounded-full bg-[#3ecf7a]" /> {g.count.toLocaleString("en-US")} <span className="text-[11px] font-medium uppercase tracking-wider text-white/70">in stock</span>
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="text-[12px] italic text-steel">{g.makes.slice(0, 5).join(" · ")}</div>
        <h3 className="headline mt-1 text-[24px] leading-[1.05]">{g.title}</h3>
        <div className="mt-2 text-[14px] text-steel">
          {g.from ? <>from <b className="text-ink">{money(g.from)}</b> · </> : null}{BUSINESS.warrantyAdj} warranty
        </div>
        <span className="mt-auto flex items-center gap-2 pt-4 text-[14.5px] font-bold">
          Browse collection <span className="grid size-7 place-items-center rounded-full bg-ink text-white transition group-hover:translate-x-1 group-hover:bg-gold">→</span>
        </span>
      </div>
    </Link>
  );
}
