import Link from "next/link";
import { PageShell } from "@/components/site-chrome";
import { QuoteForm } from "@/components/quote-form";
import {
  GoogleGIcon,
  ReviewStars,
  ReviewsMarquee,
  TrustpilotStars,
  WriteReviewButton,
} from "@/components/reviews-client";
import { BUSINESS, siteUrl } from "@/lib/business";
import { getPublishedReviews } from "@/lib/reviews";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Customer Reviews",
  description: `Read verified customer reviews for ${BUSINESS.name}. See what drivers and repair shops say about our used engines, transmissions, shipping, and warranty support.`,
};

export default async function ReviewsPage() {
  const reviews = await getPublishedReviews();
  const base = siteUrl();

  const crumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: base },
      { "@type": "ListItem", position: 2, name: "Reviews", item: `${base}/reviews` },
    ],
  };

  return (
    <PageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbLd) }} />

      {/* ───────── HERO + TRUSTPILOT SNAPSHOT + QUICK QUOTE ───────── */}
      <section className="relative overflow-hidden bg-ink text-white">
        <div className="grain pointer-events-none absolute inset-0 opacity-60" />
        <div className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-gold/15 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 pb-14 pt-10 md:px-6 lg:pb-16 lg:pt-12">
          <nav className="flex flex-wrap gap-1.5 text-[13px] text-white/50" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-gold-light">Home</Link>
            <span className="text-white/25">/</span>
            <span className="text-white/80">Reviews</span>
          </nav>

          <div className="mt-7 grid items-start gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
            {/* Left column: Trustpilot snapshot + single Write a review button */}
            <div className="min-w-0">
              <div className="flex items-center gap-3 text-[12px] font-bold uppercase tracking-[0.2em] text-gold-2">
                <span className="h-px w-8 bg-gold-2" /> Real customer experiences
              </div>
              <h1 className="headline mt-4 max-w-2xl text-[3rem] leading-[0.98] sm:text-[3.9rem] md:text-[4.4rem]">
                Hear from our <span className="text-gold-grad">customers.</span>
              </h1>
              <p className="mt-5 max-w-xl text-[16.5px] leading-relaxed text-white/70">
                Read what drivers and repair shops have shared about buying replacement engines and transmissions from{" "}
                {BUSINESS.name}, from VIN matching and photos to pallet delivery and warranty support.
              </p>

              {/* Trustpilot snapshot card (static — no outbound link) */}
              <div className="mt-7 max-w-md rounded-2xl border border-white/15 bg-white/[0.06] p-5 backdrop-blur-sm">
                <span className="block text-[10.5px] font-bold uppercase tracking-[0.12em] text-gold-2">
                  Trustpilot review snapshot
                </span>
                <div className="mt-2.5 flex flex-wrap items-baseline gap-3">
                  <div className="font-display text-[48px] font-extrabold leading-none tracking-tight text-white">
                    4.7<span className="text-[20px] font-semibold text-white/60">/5</span>
                  </div>
                  <div className="space-y-1.5">
                    <TrustpilotStars size="md" />
                    <strong className="block text-[14px] font-semibold text-white">
                      Excellent · 418 reviews
                    </strong>
                  </div>
                </div>
                <p className="mt-4 border-t border-white/12 pt-3 text-[11.5px] leading-relaxed text-white/55">
                  Trustpilot company rating snapshot · Verified buyer feedback.
                </p>
              </div>

              <div className="mt-6">
                <WriteReviewButton />
              </div>
            </div>

            {/* Right column: Junkyard Used Parts Quick Quote */}
            <aside
              id="quote"
              aria-label="Request a free quote"
              className="rounded-2xl border border-white/12 bg-ink-2/95 p-5 shadow-lift sm:p-7"
            >
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-gold-2">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-ok opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-ok" />
                </span>
                Vehicle-specific assistance
              </div>
              <h2 className="headline mt-2 text-[2rem] leading-[1.05] text-white sm:text-[2.25rem]">
                Find your replacement part.
              </h2>
              <p className="mt-1.5 mb-5 text-sm text-white/65">
                Tell us what you drive. We&apos;ll text you matched units, pricing, and mileage.
              </p>

              <QuoteForm dark placement="reviews-hero" />

              {/* Static rating strip inside quote card (no external links) */}
              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-white/70">Trustpilot</div>
                    <TrustpilotStars size="sm" />
                  </div>
                  <div className="text-right font-display text-lg font-extrabold leading-none text-white">
                    4.7<span className="text-xs font-medium text-white/55">/5</span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    <GoogleGIcon className="size-5 shrink-0" />
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-white/70">Google</div>
                      <div className="text-[11px] font-semibold text-[#f4a90b]">★★★★★</div>
                    </div>
                  </div>
                  <div className="text-right font-display text-lg font-extrabold leading-none text-white">
                    4.6<span className="text-xs font-medium text-white/55">/5</span>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
        <div className="hairline-gold" />
      </section>

      {/* ───────── HORIZONTAL SCROLLING REVIEW MARQUEE ───────── */}
      <ReviewsMarquee reviews={reviews} />

      {/* ───────── ALL GOOGLE REVIEWS GRID ───────── */}
      <section id="all-google-reviews" className="bg-[#f8fbff] py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-[#123f9c]">Google Reviews</p>
              <h2 className="mt-2 font-display text-[2rem] font-extrabold leading-[1.08] tracking-tight text-[#0b1726] sm:text-[2.6rem]">
                What customers are saying.
              </h2>
            </div>
            <p className="max-w-xs text-[14px] leading-relaxed text-[#4d6277]">
              {reviews.length} Google reviews loaded from our review feed, newest first.
            </p>
          </div>

          <div className="grid grid-cols-1 items-start gap-[18px] md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r) => (
              <article
                key={r.id}
                className="flex flex-col gap-4 rounded-[15px] border border-[#e6eef6] bg-white p-[22px] shadow-[0_8px_25px_rgba(8,27,52,0.04)] transition duration-300 hover:-translate-y-1 hover:border-[#afc9ed] hover:shadow-[0_15px_30px_rgba(20,54,96,0.08)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <ReviewStars rating={r.rating} />
                  <span className="rounded-[4px] bg-[#eef4ff] px-[7px] py-[4px] text-[10px] font-bold text-[#123f9c]">
                    {r.badge}
                  </span>
                </div>

                <p className="text-[15px] leading-[1.6] text-[#0b1726]">{r.text}</p>

                <div className="flex items-center gap-2.5 border-t border-[#e6eef6] pt-[14px]">
                  <span
                    className="grid size-9 shrink-0 place-items-center rounded-full bg-[#eaf1fa] text-[12px] font-extrabold text-[#123f9c]"
                    aria-hidden="true"
                  >
                    {r.initials}
                  </span>
                  <div className="min-w-0">
                    <strong className="block truncate text-[13px] font-bold text-[#0b1726]">{r.author}</strong>
                    <small className="mt-0.5 block text-[11px] text-[#4d6277]">
                      {r.dateLabel} · {r.badge}
                    </small>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </PageShell>
  );
}
