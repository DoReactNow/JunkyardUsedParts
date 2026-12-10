"""Turn the raw supplier catalog (data/aps-raw) into JUP's own catalog files.

  python3 -I scripts/normalize_catalog.py data/aps-raw data/catalog public/img/catalog

Writes:
  data/catalog/parts.jsonl.gz     one listing per line, ready for scripts/import-catalog.mjs
  data/catalog/collections.json.gz collections with JUP titles, kinds and member slugs
  public/img/catalog/*.jpg        local copies of the stock photos, renamed without the supplier prefix

Nothing supplier-branded reaches a public field: SKUs, ids and photo file names are kept only in
internal columns (sourceId, sourceSkus) or renamed here.
"""
import gzip, hashlib, html, json, os, re, ssl, sys, urllib.request, zlib

RAW, OUT, IMG = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)
os.makedirs(IMG, exist_ok=True)
CTX = ssl.create_default_context(cafile="/etc/ssl/cert.pem")
UA = "catalog-sync/1.0 (store owner export)"

def read_products(path):
    try:
        with gzip.open(path, "rt") as f:
            for line in f:
                try:
                    yield json.loads(line)
                except json.JSONDecodeError:
                    return
    except (EOFError, OSError):
        return  # truncated tail of a running scrape

TITLE = re.compile(r"^(\d{4}) (.+?) (?:(Used|Remanufactured) )?(Engine|Transmission)\b\s*(.*)$")
BRAND_RX = re.compile(r"\b(aps|autopowersource|auto ?power ?source)\b", re.I)

def stock_no(source_id):
    return "JU-" + hashlib.sha1(("jup:" + str(source_id)).encode()).hexdigest()[:6].upper()

def slugify(s):
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", s.lower())).strip("-")[:120]

def miles_of(v):
    m = re.search(r"([\d,]+)\s*miles", v.get("option2") or "")
    return int(m.group(1).replace(",", "")) if m else None

def warranty_of(v, condition):
    w = (v.get("option3") or "").replace(" warranty", "").strip()
    if condition == "Remanufactured":
        return w or "3 years / 100,000 miles"
    return "3 months"  # JUP standard warranty on used units

def spec_fields(body):
    """Pull the 'Specifications' key/value list out of the description."""
    text = html.unescape(re.sub(r"<[^>]+>", "\n", body or ""))
    out = {}
    for key in ["Vehicle Type", "Displacement", "Fuel", "Transmission Type", "Drivetrain", "Engine Code", "Cylinders", "Aspiration"]:
        m = re.search(re.escape(key) + r":\s*\n*\s*([^\n]+)", text)
        if m:
            val = m.group(1).strip()
            if val and len(val) < 60:
                out[key] = val
    return out

image_map = {}  # supplier src (no query) -> local path

def local_image(src):
    base = src.split("?")[0]
    if base in image_map:
        return image_map[base]
    name = base.rsplit("/", 1)[-1]
    name = re.sub(r"^(aps|autopowersource)[-_]", "", name, flags=re.I)
    name = re.sub(r"\.(png|jpe?g|webp)$", "", name, flags=re.I).replace("_", "-").lower()
    name = BRAND_RX.sub("", name).strip("-") or hashlib.sha1(base.encode()).hexdigest()[:10]
    dest = os.path.join(IMG, name + ".jpg")
    if not os.path.exists(dest):
        url = base + "?width=1200"
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=60, context=CTX) as r:
            data = r.read()
        open(dest, "wb").write(data)
    image_map[base] = "/img/catalog/" + name + ".jpg"
    return image_map[base]

def main():
    products = list(read_products(os.path.join(RAW, "products.jsonl.gz")))
    print("raw products:", len(products))
    seen, rows, skipped = set(), [], 0
    for p in products:
        if p["id"] in seen:
            continue
        seen.add(p["id"])
        m = TITLE.match(p["title"].strip())
        if not m:
            skipped += 1
            continue
        year, rest, condition, part_type, spec = m.groups()
        condition = condition or ("Remanufactured" if "reman" in (p.get("product_type") or "").lower() else "Used")
        make = p.get("vendor") or rest.split(" ")[0]
        model = rest[len(make):].strip() if rest.lower().startswith(make.lower()) else rest.split(" ", 1)[-1]
        if not model:
            skipped += 1
            continue
        units = []
        for v in sorted(p["variants"], key=lambda v: float(v["price"] or 0)):
            price = round(float(v["price"] or 0))
            quote_only = (v.get("option1") or "").lower().startswith("call for price") or price <= 0
            units.append({
                "sku": None,  # filled below with JUP unit numbers
                "condition": "Remanufactured" if condition == "Remanufactured" else "Inspected & complete",
                "miles": miles_of(v),
                "price": None if quote_only else price,
                "warranty": warranty_of(v, condition),
                "available": bool(v.get("available", True)),
                "_src": v.get("sku") or "",
            })
        priced = [u for u in units if u["price"]]
        if not units:
            skipped += 1
            continue
        sn = stock_no(p["id"])
        for i, u in enumerate(units, 1):
            u["sku"] = f"{sn}-{i}"
        src_skus = [u.pop("_src") for u in units]
        images = [local_image(i["src"]) for i in p.get("images", [])[:4]]
        specs = spec_fields(p.get("body_html"))
        title = f"{year} {make} {model} {'Remanufactured' if condition == 'Remanufactured' else 'Used'} {part_type}"
        rows.append({
            "sourceId": str(p["id"]),
            "sourceSkus": src_skus,
            "slug": slugify(f"{year} {make} {model} {condition} {part_type} {spec}") or p["handle"],
            "stockNo": sn,
            "partType": part_type,
            "year": int(year),
            "make": make,
            "model": model,
            "spec": BRAND_RX.sub("", spec).strip(" ,;"),
            "title": title,
            "condition": "Remanufactured" if condition == "Remanufactured" else "Used, inspected & complete",
            "price": min(u["price"] for u in priced) if priced else 0,
            "mileage": next((u["miles"] for u in units if u["price"] == (min(x["price"] for x in priced) if priced else None)), None),
            "warranty": units[0]["warranty"],
            "photos": images,
            "units": units,
            "specs": specs,
            "tags": [t for t in p.get("tags", []) if not BRAND_RX.search(t)],
            "handle": p["handle"],
            "status": "available" if any(u["available"] for u in units) else "sold",
        })
    # unique slugs
    used = {}
    for r in rows:
        s = r["slug"]
        if s in used:
            used[s] += 1
            r["slug"] = f"{s}-{used[s]}"
        else:
            used[s] = 1
    by_handle = {r.pop("handle"): r["slug"] for r in rows}
    with gzip.open(os.path.join(OUT, "parts.jsonl.gz"), "wt", compresslevel=9) as f:
        for r in rows:
            f.write(json.dumps(r) + "\n")
    print("listings:", len(rows), "skipped:", skipped, "images:", len(image_map))

    # collections
    cols = json.load(open(os.path.join(RAW, "collections.json")))
    membership = json.load(open(os.path.join(RAW, "membership.json"))) if os.path.exists(os.path.join(RAW, "membership.json")) else {}
    out = []
    for c in cols:
        members = [by_handle[h] for h in membership.get(c["handle"], []) if h in by_handle]
        if not members:
            continue
        title = BRAND_RX.sub("", c["title"]).strip(" -|·") or c["title"]
        h = c["handle"]
        kind = "engine" if "engine" in h else "transmission" if "transmission" in h else "other"
        out.append({
            "slug": BRAND_RX.sub("", h).strip("-"),
            "title": title,
            "kind": kind,
            "members": members,
        })
    with gzip.open(os.path.join(OUT, "collections.json.gz"), "wt", compresslevel=9) as f:
        json.dump(out, f)
    print("collections:", len(out))

main()
