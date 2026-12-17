import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { REVIEW_BADGES, initialsFor } from "@/lib/reviews";
import { AdminNav } from "../admin-nav";
import { moderateReview } from "../actions";
import { ReviewStars } from "@/components/reviews-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reviews", robots: { index: false, follow: false } };

const TABS = [
  ["pending", "Pending"],
  ["approved", "Approved"],
  ["rejected", "Rejected"],
  ["all", "All"],
] as const;

export default async function ReviewsAdmin({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const { status: rawStatus } = await searchParams;
  const status = TABS.some(([k]) => k === rawStatus) ? rawStatus! : "pending";

  const [reviews, counts] = db.review
    ? await Promise.all([
        db.review.findMany({
          where: status === "all" ? {} : { status },
          orderBy: [{ createdAt: "desc" }],
          take: 200,
        }),
        db.review.groupBy({ by: ["status"], _count: true }),
      ])
    : [[], []];

  const countOf = (s: string) =>
    s === "all" ? counts.reduce((sum, c) => sum + c._count, 0) : (counts.find((c) => c.status === s)?._count ?? 0);

  const statusPill: Record<string, string> = {
    pending: "bg-gold/20 text-gold-dark",
    approved: "bg-ok/15 text-ok",
    rejected: "bg-bad/10 text-bad",
  };

  return (
    <div className="min-h-screen bg-paper">
      <AdminNav active="reviews" />
      <div className="mx-auto max-w-5xl px-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl uppercase">Customer Reviews</h1>
            <p className="text-sm text-steel">
              Review submissions from{" "}
              <Link href="/reviews" target="_blank" className="underline hover:text-ink">
                /reviews
              </Link>{" "}
              queue here for approval. Choose the badge label (Google, Verified, or Customer) when approving.
            </p>
          </div>
          <nav className="flex flex-wrap gap-1.5 text-sm">
            {TABS.map(([key, label]) => (
              <Link
                key={key}
                href={`/admin/reviews?status=${key}`}
                className={`rounded-full border px-3.5 py-1.5 font-medium transition ${
                  status === key ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink"
                }`}
              >
                {label} <span className="ml-1 opacity-70">({countOf(key)})</span>
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-6 space-y-4">
          {reviews.length === 0 ? (
            <div className="rounded-xl border border-line bg-white p-10 text-center text-sm text-steel">
              No {status === "all" ? "" : `${status} `}reviews right now.
            </div>
          ) : (
            reviews.map((r) => (
              <article key={r.id} className="rounded-xl border border-line bg-white p-5 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#eaf1fa] text-xs font-extrabold text-[#123f9c]">
                      {initialsFor(r.author)}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-base text-ink">{r.author}</strong>
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${statusPill[r.status] || "bg-sand text-ink"}`}>
                          {r.status}
                        </span>
                        <span className="rounded-[4px] bg-[#eef4ff] px-2 py-0.5 text-[11px] font-bold text-[#123f9c]">
                          {r.badge}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-steel">
                        <ReviewStars rating={r.rating} />
                        <span>Submitted {r.createdAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="mt-4 rounded-lg bg-paper/70 p-3.5 text-[15px] leading-relaxed text-ink">{r.body}</p>

                <form action={moderateReview} className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
                  <input type="hidden" name="id" value={r.id} />

                  <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-steel">
                    <span>Badge:</span>
                    <select
                      name="badge"
                      defaultValue={r.badge}
                      className="h-9 rounded-lg border border-line bg-white px-2.5 text-sm font-semibold text-ink outline-none focus:border-gold"
                    >
                      {REVIEW_BADGES.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="submit"
                    name="decision"
                    value="approve"
                    className="inline-flex h-9 items-center rounded-lg bg-[#087953] px-3.5 text-xs font-semibold text-white transition hover:brightness-110"
                  >
                    {r.status === "approved" ? "Save badge" : "Approve & publish"}
                  </button>

                  {r.status !== "rejected" && (
                    <button
                      type="submit"
                      name="decision"
                      value="reject"
                      className="inline-flex h-9 items-center rounded-lg border border-line bg-white px-3.5 text-xs font-semibold text-ink transition hover:bg-sand"
                    >
                      Reject
                    </button>
                  )}

                  {r.status !== "pending" && (
                    <button
                      type="submit"
                      name="decision"
                      value="pending"
                      className="inline-flex h-9 items-center rounded-lg border border-line bg-white px-3.5 text-xs font-semibold text-steel transition hover:text-ink"
                    >
                      Move to pending
                    </button>
                  )}

                  <button
                    type="submit"
                    name="decision"
                    value="delete"
                    className="ml-auto inline-flex h-9 items-center rounded-lg border border-bad/25 px-3 text-xs font-semibold text-bad transition hover:bg-bad/10"
                  >
                    Delete
                  </button>
                </form>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
