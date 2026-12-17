import { db } from "@/lib/db";
import { STATIC_REVIEWS, type ReviewBadge } from "@/data/reviews";

export const REVIEW_BADGES: readonly ReviewBadge[] = ["Google", "Verified", "Customer"] as const;

export function isReviewBadge(value: string): value is ReviewBadge {
  return (REVIEW_BADGES as readonly string[]).includes(value);
}

export interface PublishedReview {
  id: string;
  author: string;
  initials: string;
  rating: number;
  text: string;
  dateLabel: string;
  badge: ReviewBadge;
}

export function initialsFor(name: string): string {
  const words = name
    .trim()
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "JU";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export function formatRelativeReviewDate(date: Date): string {
  const days = Math.max(0, Math.floor((Date.now() - date.getTime()) / 86_400_000));
  if (days === 0) return "Just now";
  if (days === 1) return "a day ago";
  if (days < 7) return `${days} days ago`;
  const weeks = Math.floor(days / 7);
  if (weeks === 1) return "a week ago";
  if (weeks < 4) return `${weeks} weeks ago`;
  const months = Math.floor(days / 30);
  if (months <= 1) return "a month ago";
  if (months < 12) return `${months} months ago`;
  const years = Math.floor(days / 365);
  return years <= 1 ? "a year ago" : `${years} years ago`;
}

/** Approved user-submitted reviews (newest first) followed by the 100 base reviews. */
export async function getPublishedReviews(): Promise<PublishedReview[]> {
  const approved = db.review
    ? await db.review
        .findMany({
          where: { status: "approved" },
          orderBy: [{ approvedAt: "desc" }, { createdAt: "desc" }],
        })
        .catch(() => [])
    : [];

  const dynamic: PublishedReview[] = approved.map((r) => ({
    id: r.id,
    author: r.author,
    initials: initialsFor(r.author),
    rating: Math.min(5, Math.max(1, r.rating)),
    text: r.body,
    dateLabel: formatRelativeReviewDate(r.approvedAt ?? r.createdAt),
    badge: isReviewBadge(r.badge) ? r.badge : "Customer",
  }));

  return [...dynamic, ...STATIC_REVIEWS];
}
