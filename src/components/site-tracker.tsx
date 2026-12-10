"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { rememberAttribution } from "@/lib/attribution";
import { track, type TrackType } from "@/lib/track";

/**
 * Live website activity (Admin → Live). One event per page: the page's <TrackData> tells what it is
 * (a part, a search, checkout), otherwise it's a page view. Also records taps on call / text / email
 * links and the first time a visitor starts filling in a quote form. Never runs on /admin.
 */
export function SiteTracker() {
  return (
    <Suspense fallback={null}>
      <Tracker />
    </Suspense>
  );
}

function Tracker() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    rememberAttribution();
    // Let the new page's markup settle, then read what it says about itself.
    const t = setTimeout(() => {
      const el = document.querySelector<HTMLElement>("[data-jg-track]");
      let data: { type?: TrackType; ref?: string; meta?: Record<string, unknown> } = {};
      try {
        data = el ? JSON.parse(el.dataset.jgTrack || "{}") : {};
      } catch {}
      track(data.type ?? "page_view", { ref: data.ref, meta: data.meta });
    }, 150);
    return () => clearTimeout(t);
  }, [pathname, search]);

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      const href = a?.getAttribute("href") || "";
      const type: TrackType | null = href.startsWith("tel:") ? "call_click" : href.startsWith("sms:") ? "text_click" : href.startsWith("mailto:") ? "email_click" : null;
      if (type) track(type, { meta: { label: (a?.textContent || "").trim().slice(0, 60) } });
    };
    const started = new WeakSet<Element>();
    const onFocus = (e: FocusEvent) => {
      const form = (e.target as Element | null)?.closest?.("form[data-jg-quote]");
      if (!form || started.has(form)) return;
      started.add(form);
      track("quote_start", { meta: { placement: form.getAttribute("data-jg-quote") || "quote-form" } });
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("focusin", onFocus, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("focusin", onFocus, true);
    };
  }, [pathname]);

  return null;
}
