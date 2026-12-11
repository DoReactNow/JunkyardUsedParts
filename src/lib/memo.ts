// In-process cache for expensive catalog summaries (counts, facets, engine codes) that only change when
// the catalog is imported. "Stale while refreshing": once a value exists, every request gets it instantly;
// after `ttlMs` the next request still gets the old value while a fresh one is computed in the background.
// The app is one long-running container on the VPS, so a module-level Map is enough.

type Entry<T> = { at: number; value?: T; pending?: Promise<T> };
const store = new Map<string, Entry<unknown>>();

export function cached<T>(key: string, ttlMs: number, compute: () => Promise<T>): Promise<T> {
  const e = store.get(key) as Entry<T> | undefined;
  const fresh = e && "value" in e && Date.now() - e.at < ttlMs;
  if (fresh) return Promise.resolve(e!.value as T);

  const refresh = () => {
    if (e?.pending) return e.pending;
    const entry: Entry<T> = e ?? { at: 0 };
    entry.pending = compute()
      .then((value) => {
        entry.value = value;
        entry.at = Date.now();
        return value;
      })
      .finally(() => {
        entry.pending = undefined;
      });
    store.set(key, entry as Entry<unknown>);
    return entry.pending;
  };

  // A stale value is served right away; only the very first request for a key waits.
  if (e && "value" in e) {
    refresh().catch((err) => console.error(`[cache] refresh of ${key} failed`, err));
    return Promise.resolve(e.value as T);
  }
  return refresh();
}

/** Drop everything (e.g. after a catalog import in this process). */
export function clearCache() {
  store.clear();
}

/** Catalog summaries: an hour is plenty, the catalog changes only on import (and is refreshed in the background). */
export const CATALOG_TTL = 60 * 60_000;
