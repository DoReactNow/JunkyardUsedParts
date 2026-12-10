// Browser-only: first- and last-touch ad/UTM attribution, kept in localStorage so every lead records
// where it came from (the Lead desk "Lead source" breakdown). Written by <SiteTracker />.
const KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "gbraid", "wbraid", "fbclid", "msclkid"];
const FIRST = "ju_first";
const LAST = "ju_last";

/** Remembers the landing page, referrer and ad parameters of the first visit, and the latest ad click. */
export function rememberAttribution() {
  try {
    const url = new URL(location.href);
    const found: Record<string, string> = {};
    KEYS.forEach((k) => {
      const v = url.searchParams.get(k);
      if (v) found[k] = v.slice(0, 200);
    });
    if (!localStorage.getItem(FIRST)) {
      localStorage.setItem(FIRST, JSON.stringify({ landing: url.pathname, referrer: externalReferrer(), t: Date.now(), ...found }));
    }
    if (Object.keys(found).length) localStorage.setItem(LAST, JSON.stringify({ ...found, t: Date.now() }));
  } catch {}
}

/** The referrer when it is another site ("" for direct visits and our own pages). */
export function externalReferrer() {
  try {
    const r = document.referrer;
    if (!r || new URL(r).host === location.host) return "";
    return r.slice(0, 200);
  } catch {
    return "";
  }
}

/** Attribution to send with a lead: { first, last, page, placement }. */
export function readAttribution(placement: string): Record<string, unknown> {
  try {
    return {
      first: JSON.parse(localStorage.getItem(FIRST) || "null"),
      last: JSON.parse(localStorage.getItem(LAST) || "null"),
      page: location.pathname,
      placement,
    };
  } catch {
    return { placement };
  }
}
