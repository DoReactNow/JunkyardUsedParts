"""Pull the full Auto Power Source catalog (our own store) from its public Shopify JSON.

Output (data/aps-raw/):
  sitemap_handles.txt   every product handle listed in the sitemaps
  collections.json      every collection (title, handle, description, image)
  products.jsonl.gz     one product per line (Shopify products.json shape), de-duplicated by id
Resumable: re-running skips collections already finished (progress.json).
"""
import gzip, json, os, re, ssl, subprocess, sys, time, urllib.request, urllib.error
CTX = ssl.create_default_context(cafile="/etc/ssl/cert.pem")

BASE = "https://autopowersource.com"
OUT = sys.argv[1]
UA = os.environ.get("SCRAPE_UA", "catalog-sync/1.0 (store owner export)")
DELAY = float(os.environ.get("SCRAPE_DELAY", "3"))

def get(url, tries=10):
    """Polite fetch through curl (same honest user agent, one request every DELAY seconds).
    On HTTP 429 it waits progressively longer (1, 2, 4 ... up to 10 minutes) instead of giving up."""
    for i in range(tries):
        r = subprocess.run(
            ["curl", "-sS", "-L", "--max-time", "90", "-A", UA, "-H", "Accept: application/json,text/xml,*/*",
             "-w", "\n%{http_code}", url],
            capture_output=True, text=True,
        )
        body, _, code = r.stdout.rpartition("\n")
        code = int(code) if code.isdigit() else 0
        if code == 200:
            time.sleep(DELAY)
            return body
        if code in (400, 404):
            return None
        wait = min(600, 60 * (2 ** i)) if code == 429 else 10 * (i + 1)
        print(f"  HTTP {code or r.stderr.strip()[:80]} on {url}; waiting {wait}s", flush=True)
        time.sleep(wait)
    print("  GAVE UP (skipping): " + url, flush=True)
    return None

def sitemaps():
    idx = get(BASE + "/sitemap.xml")
    return [u.replace("&amp;", "&") for u in re.findall(r"<loc>([^<]+)</loc>", idx)]

def main():
    os.makedirs(OUT, exist_ok=True)
    prog_path = os.path.join(OUT, "progress.json")
    prog = json.load(open(prog_path)) if os.path.exists(prog_path) else {"done": []}

    # 1. sitemap handles
    hp = os.path.join(OUT, "sitemap_handles.txt")
    sm = sitemaps()
    if not os.path.exists(hp):
        handles = []
        for u in sm:
            if "sitemap_products_" in u:
                x = get(u) or ""
                handles += re.findall(r"<loc>https://autopowersource\.com/products/([^<]+)</loc>", x)
                print(f"sitemap {u.split('?')[0].rsplit('/',1)[-1]}: total {len(handles)}", flush=True)
        open(hp, "w").write("\n".join(handles))
    handles = open(hp).read().split()
    print("sitemap handles:", len(handles), flush=True)

    # 2. collections
    cp = os.path.join(OUT, "collections.json")
    if not os.path.exists(cp):
        cols, page = [], 1
        while True:
            x = get(f"{BASE}/collections.json?limit=250&page={page}")
            batch = json.loads(x)["collections"] if x else []
            if not batch: break
            cols += batch; page += 1
        json.dump(cols, open(cp, "w"))
    cols = json.load(open(cp))
    print("collections:", len(cols), flush=True)

    # 3. products: global feed first (first 25k), then each collection, then gaps by handle
    seen = set()
    pp = os.path.join(OUT, "products.jsonl.gz")
    if os.path.exists(pp):
        # Recover everything readable (an interrupted run can leave a truncated gzip member), then rewrite cleanly.
        good = []
        try:
            with gzip.open(pp, "rt") as f:
                for line in f:
                    try:
                        p = json.loads(line)
                    except json.JSONDecodeError:
                        break
                    if p["handle"] not in seen:
                        seen.add(p["handle"]); good.append(line if line.endswith("\n") else line + "\n")
        except (EOFError, OSError) as e:
            print("recovered after", repr(e), flush=True)
        with gzip.open(pp + ".tmp", "wt") as f:
            f.writelines(good)
        os.replace(pp + ".tmp", pp)
        print("resuming with", len(seen), "products", flush=True)
    membership_path = os.path.join(OUT, "membership.json")
    membership = json.load(open(membership_path)) if os.path.exists(membership_path) else {}

    out = gzip.open(pp, "at")
    def feed(path, tag):
        page, new = 1, 0
        members = []
        while page * 250 <= 25000:
            x = get(f"{BASE}{path}?limit=250&page={page}")
            batch = json.loads(x).get("products", []) if x else []
            if not batch: break
            for p in batch:
                members.append(p["handle"])
                if p["handle"] not in seen:
                    seen.add(p["handle"]); out.write(json.dumps(p) + "\n"); new += 1
            page += 1
        out.flush()
        return new, members

    # Biggest collections first (they cover the most products per request); year-only collections last.
    def rank(h):
        if h in ("used-engines-for-sale", "used-transmissions-for-sale", "all"): return 0
        if re.match(r"^\d{4}-", h): return 3
        if re.match(r"^used-[a-z-]+-(engines|transmissions)-for-sale$", h): return 1
        return 2
    ordered = sorted(cols, key=lambda c: (rank(c["handle"]), -(c.get("products_count") or 0)))
    targets = [("/products.json", "__all__")] + [(f"/collections/{c['handle']}/products.json", c["handle"]) for c in ordered]
    for path, tag in targets:
        if tag in prog["done"]: continue
        new, members = feed(path, tag)
        if not members and tag != "__all__":
            print(f"{tag}: nothing returned, will retry on the next run", flush=True)
            continue
        if tag != "__all__": membership[tag] = members
        prog["done"].append(tag)
        json.dump(prog, open(prog_path, "w")); json.dump(membership, open(membership_path, "w"))
        print(f"{tag}: {len(members)} listed, {new} new, total {len(seen)}", flush=True)

    missing = [h for h in handles if h not in seen]
    print("missing after collections:", len(missing), flush=True)
    for i, h in enumerate(missing):
        x = get(f"{BASE}/products/{h}.json")
        if x:
            p = json.loads(x)["product"]
            # single-product JSON has the same core fields; keep shape
            seen.add(p["handle"]); out.write(json.dumps(p) + "\n")
        if i % 200 == 0:
            out.flush(); print(f"  gap fill {i}/{len(missing)}", flush=True)
    out.close()
    print("DONE total products:", len(seen), flush=True)

main()
