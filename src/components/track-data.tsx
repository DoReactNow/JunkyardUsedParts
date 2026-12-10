import type { TrackType } from "@/lib/track";

/** Tells <SiteTracker /> what this page is (a part, a search, checkout). Renders an empty hidden span. */
export function TrackData({ type, unitRef, meta }: { type: TrackType; unitRef?: string | null; meta?: Record<string, unknown> }) {
  return <span hidden data-jg-track={JSON.stringify({ type, ref: unitRef || undefined, meta })} />;
}
