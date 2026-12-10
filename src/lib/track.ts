// Browser-only: sends one website-activity event to /api/track (Admin → Live). No personal data:
// a random per-tab session id, the page, and a few facts about what was viewed or tapped.
import { externalReferrer } from "./attribution";

export type TrackType =
  | "page_view" | "part_view" | "search" | "vin_lookup" | "quote_start" | "checkout_start"
  | "call_click" | "text_click" | "email_click";

const SESSION = "ju_sid";
const SOURCE = "ju_src";

function sessionId() {
  try {
    let id = sessionStorage.getItem(SESSION);
    if (!id) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 20);
      sessionStorage.setItem(SESSION, id);
    }
    return id;
  } catch {
    return null;
  }
}

/** Where this visit came from: utm_source on the landing page, else the referring site. Kept for the visit. */
function visitSource() {
  try {
    let s = sessionStorage.getItem(SOURCE);
    if (s === null) {
      const utm = new URL(location.href).searchParams.get("utm_source");
      s = utm ? `utm:${utm.slice(0, 60)}` : externalReferrer();
      sessionStorage.setItem(SOURCE, s);
    }
    return s || undefined;
  } catch {
    return undefined;
  }
}

export function track(type: TrackType, extra: { ref?: string | null; meta?: Record<string, unknown> } = {}) {
  if (typeof window === "undefined" || location.pathname.startsWith("/admin")) return;
  const sid = sessionId();
  if (!sid) return;
  const body = JSON.stringify({ type, path: `${location.pathname}${location.search}`.slice(0, 300), ref: extra.ref || undefined, sessionId: sid, source: visitSource(), meta: extra.meta ?? {} });
  try {
    if (navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) return;
  } catch {}
  fetch("/api/track", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
}
