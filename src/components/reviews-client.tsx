"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BUSINESS } from "@/lib/business";
import type { PublishedReview } from "@/lib/reviews";
import { CheckIcon } from "./icons";

export function GoogleGIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.8 3-4.4 3-7.3z" />
      <path fill="#34A853" d="M12 22c2.7 0 5-1 6.6-2.4l-3.2-2.5a6.2 6.2 0 0 1-9.2-3.2H2.9v2.6A10 10 0 0 0 12 22z" />
      <path fill="#FBBC05" d="M6.2 13.9a6 6 0 0 1 0-3.8V7.5H2.9a10 10 0 0 0 0 9l3.3-2.6z" />
      <path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A9.7 9.7 0 0 0 12 2a10 10 0 0 0-9.1 5.5l3.3 2.6A6 6 0 0 1 12 6z" />
    </svg>
  );
}

export function TrustpilotStars({ size = "sm" }: { size?: "sm" | "md" }) {
  const dim = size === "md" ? "size-6 text-[14px]" : "size-[18px] text-[11px]";
  return (
    <span className="inline-flex items-center gap-[2px]" role="img" aria-label="4.7 out of 5 stars on Trustpilot">
      {[1, 2, 3, 4].map((n) => (
        <span key={n} className={`grid place-items-center rounded-[2px] bg-[#00b67a] leading-none text-white ${dim}`} aria-hidden="true">
          ★
        </span>
      ))}
      <span
        className={`relative grid place-items-center overflow-hidden rounded-[2px] bg-[#dcdce6] leading-none text-white ${dim}`}
        aria-hidden="true"
      >
        <span className="absolute inset-y-0 left-0 w-[70%] bg-[#00b67a]" />
        <span className="relative z-10">★</span>
      </span>
    </span>
  );
}

/** Green square star strip matching the reference review tiles. */
export function ReviewStars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-[2px]" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          aria-hidden="true"
          className={`grid size-[18px] place-items-center rounded-[2px] text-[12px] leading-none ${
            n <= rating ? "bg-[#087953] text-white" : "bg-[#e6edf5] text-[#9aabbe]"
          }`}
        >
          ★
        </span>
      ))}
    </span>
  );
}

/** Single "Write a review" CTA button + in-page popup modal card. */
export function WriteReviewButton() {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [author, setAuthor] = useState("");
  const [body, setBody] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<"idle" | "submitting" | "done">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (window.location.hash) return;
    const toTop = () => {
      const html = document.documentElement;
      const prev = html.style.scrollBehavior;
      html.style.scrollBehavior = "auto";
      window.scrollTo(0, 0);
      html.style.scrollBehavior = prev;
    };
    toTop();
    const raf = requestAnimationFrame(toTop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function openModal() {
    setError("");
    setState("idle");
    setOpen(true);
  }

  function closeModal() {
    setOpen(false);
    if (state === "done") {
      setAuthor("");
      setBody("");
      setRating(5);
      setState("idle");
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setState("submitting");
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ author, rating, body, website }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not submit review.");
      setState("done");
    } catch (err) {
      setState("idle");
      setError(err instanceof Error ? err.message : "Could not submit review.");
    }
  }

  const shownRating = hoverRating || rating;

  return (
    <>
      <button type="button" onClick={openModal} className="btn-gold !h-[50px] !px-6 text-[15px]">
        Write a review
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/75 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="write-review-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}
          >
          <div className="relative w-full max-w-lg rounded-2xl border border-[#e0e8f3] bg-white p-6 text-ink shadow-lift sm:p-7">
            <button
              type="button"
              onClick={closeModal}
              aria-label="Close review modal"
              className="absolute right-4 top-4 grid size-9 place-items-center rounded-lg text-steel transition hover:bg-paper hover:text-ink"
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>

            {state === "done" ? (
              <div className="py-4 text-center">
                <div className="mx-auto grid size-12 place-items-center rounded-full bg-[#087953] text-white">
                  <CheckIcon className="size-6" />
                </div>
                <h2 id="write-review-title" className="mt-4 font-display text-2xl font-bold text-ink">
                  Thank you for your review!
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-steel">
                  Your review has been submitted and is queued for approval by the {BUSINESS.name} team before appearing on this page.
                </p>
                <button type="button" onClick={closeModal} className="btn-dark mt-6 w-full">
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="space-y-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#123f9c]">Customer Review</div>
                  <h2 id="write-review-title" className="mt-1 font-display text-2xl font-bold text-ink">
                    Write a review
                  </h2>
                  <p className="mt-1 text-sm text-steel">
                    Tell other drivers and repair shops about your experience with {BUSINESS.name}.
                  </p>
                </div>

                {/* Honeypot */}
                <input
                  type="text"
                  name="website"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  className="hidden"
                  aria-hidden="true"
                />

                <div>
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink/80">Your rating</span>
                  <div className="flex items-center gap-3">
                    <div className="inline-flex gap-1.5" onMouseLeave={() => setHoverRating(0)}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRating(n)}
                          onMouseEnter={() => setHoverRating(n)}
                          aria-label={`Rate ${n} out of 5 stars`}
                          className={`grid size-8 place-items-center rounded-[4px] text-lg leading-none transition ${
                            n <= shownRating ? "bg-[#087953] text-white" : "bg-[#e6edf5] text-[#9aabbe]"
                          }`}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                    <span className="text-sm font-semibold text-ink/75">{shownRating} / 5</span>
                  </div>
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/80">Your name</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    className="field"
                    placeholder="e.g. Alex Morgan"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/80">Your review</span>
                  <textarea
                    required
                    minLength={10}
                    maxLength={1200}
                    rows={4}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    className="w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-[15px] text-ink shadow-[inset_0_1px_1px_rgb(0_0_0/0.03)] outline-none transition placeholder:text-steel/70 focus:border-gold focus:ring-4 focus:ring-gold/15"
                    placeholder="Share how the VIN matching, shipping, or support went..."
                  />
                </label>

                {error && <p className="text-sm font-medium text-bad">{error}</p>}

                <div className="flex flex-wrap justify-end gap-2.5 pt-1">
                  <button type="button" onClick={closeModal} className="btn-ghost">
                    Cancel
                  </button>
                  <button type="submit" disabled={state === "submitting"} className="btn-gold">
                    {state === "submitting" ? "Submitting…" : "Submit review"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}

const AVATAR_TONES = [
  "bg-[#e7effb] text-[#1c519a]",
  "bg-[#fff0e3] text-[#a34a17]",
  "bg-[#def2ed] text-[#0d6b54]",
] as const;

/** Horizontal scrolling marquee strip (stays on-page with zero outbound links). */
export function ReviewsMarquee({ reviews }: { reviews: PublishedReview[] }) {
  const [paused, setPaused] = useState(false);
  const featured = reviews.slice(0, 12);
  const loop = [...featured, ...featured];

  return (
    <section className="overflow-hidden border-b border-[#e8eef6] bg-white py-9 md:py-10" aria-labelledby="google-reviews-marquee-title">
      <div className="mx-auto mb-6 flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 md:px-6">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#123f9c]">
            <GoogleGIcon className="size-5" />
            <span>Google Customer Reviews</span>
          </div>
          <h2 id="google-reviews-marquee-title" className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-[#14213a] sm:text-[1.9rem]">
            Real stories. More confidence.
          </h2>
          <p className="mt-1 text-sm text-[#4d6277]">Latest reviews from our customer review feed.</p>
        </div>

        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          className="min-h-[40px] rounded-lg border border-[#dce6f2] bg-[#f0f5fb] px-3.5 py-2 text-[13px] font-bold text-[#24456c] transition hover:bg-[#e5effc]"
        >
          {paused ? "Resume reviews" : "Pause reviews"}
        </button>
      </div>

      <div className="relative overflow-hidden">
        <div
          className="marquee flex w-max gap-4 px-4"
          style={{
            animationDuration: "75s",
            ...(paused ? { animationPlayState: "paused" } : {}),
          }}
        >
          {loop.map((r, i) => (
            <article
              key={`${r.id}-${i}`}
              aria-hidden={i >= featured.length || undefined}
              className="flex min-h-[245px] w-[290px] shrink-0 flex-col rounded-2xl border border-[#e0e8f3] bg-white p-[22px] shadow-[0_8px_25px_rgba(23,55,102,0.04)] transition duration-300 hover:-translate-y-1 hover:border-[#afc9ed] hover:shadow-[0_15px_30px_rgba(20,54,96,0.08)] sm:w-[326px]"
            >
              <div className="mb-3.5 flex items-center gap-2.5">
                <span className={`grid size-[41px] shrink-0 place-items-center rounded-full text-[13px] font-extrabold ${AVATAR_TONES[i % 3]}`}>
                  {r.initials}
                </span>
                <div className="min-w-0 flex-1">
                  <strong className="block truncate text-[14.5px] font-bold text-[#142238]">{r.author}</strong>
                  <small className="mt-0.5 block truncate text-[12px] text-[#61728a]">{r.dateLabel}</small>
                </div>
                {r.badge === "Google" ? (
                  <GoogleGIcon className="size-5 shrink-0" />
                ) : (
                  <span className="rounded-[4px] bg-[#eef4ff] px-1.5 py-0.5 text-[10px] font-bold text-[#123f9c]">{r.badge}</span>
                )}
              </div>

              <div className="mb-2.5 flex items-center gap-2" role="img" aria-label={`${r.rating} out of 5 stars`}>
                <span className="text-[16px] leading-none tracking-[2px] text-[#f4a90b]" aria-hidden="true">
                  {"★".repeat(r.rating)}
                  {r.rating < 5 && <span className="text-[#8795a8]">{"★".repeat(5 - r.rating)}</span>}
                </span>
                <span className="text-[12px] font-bold text-[#566b85]" aria-hidden="true">
                  {r.rating}/5
                </span>
              </div>

              <p className="line-clamp-6 text-[15px] leading-[1.6] text-[#344862]">{r.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
