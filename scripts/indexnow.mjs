// Tells Bing and the other IndexNow search engines which pages are new or changed (Google doesn't use it).
// Reads the live sitemaps, so only public, indexable URLs are ever sent. Run by the deploy after each release:
//   node scripts/indexnow.mjs [since]      since = ISO date; without it every URL in the sitemaps is sent
//   node scripts/indexnow.mjs --dry-run    count only
// The key is public by design: the search engine checks it against /<key>.txt on this site.
const KEY = "6d0afc5969233a97f230060f97923cca";
const args = process.argv.slice(2);
const dry = args.includes("--dry-run");
const since = args.find((a) => !a.startsWith("--"));
const from = since ? new Date(since) : null;
if (from && Number.isNaN(from.getTime())) throw new Error(`[indexnow] bad date: ${since}`);

const site = (process.env.SITE_URL || "https://junkyardusedparts.com").replace(/\/$/, "");
const local = `http://127.0.0.1:${process.env.PORT || 3000}`; // read from the app itself, not through the proxy
const read = async (path) => {
  const r = await fetch(`${local}${path}`);
  if (!r.ok) throw new Error(`[indexnow] ${path} answered ${r.status}`);
  return r.text();
};

const files = [...(await read("/sitemap.xml")).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const urls = [];
for (const f of files) {
  for (const [, entry] of (await read(f)).matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = entry.match(/<loc>([^<]+)<\/loc>/)?.[1]?.replace(/&amp;/g, "&");
    const mod = entry.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1];
    if (loc?.startsWith(`${site}/`) || loc === site) if (!from || (mod && new Date(mod) >= from)) urls.push(loc);
  }
}
console.log(`[indexnow] ${urls.length} URLs${since ? ` changed since ${since}` : ""}`);

for (let i = 0; !dry && i < urls.length; i += 10_000) {
  const r = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(site).host, key: KEY, keyLocation: `${site}/${KEY}.txt`, urlList: urls.slice(i, i + 10_000) }),
  });
  console.log(`[indexnow] batch ${i / 10_000 + 1}: ${r.status}`);
  if (!r.ok) throw new Error(`[indexnow] refused: ${r.status} ${(await r.text()).slice(0, 200)}`);
}
