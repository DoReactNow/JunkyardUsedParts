# Junkyard Used Parts — junkyardusedparts.com

Storefront, lead capture and staff text inbox for **Junkyard Used Parts**
(2727 75th St W, Bradenton, FL 34209 · call (904) 481-5300 · text (847) 929-8958 · support@JunkyardUsedParts.com).

- Look and layout follow the autopowersource.com storefront (hero + part finder, VIN bar, shop-by-make
  collections, engine-code directory, product page with real mileage units), with its own brand:
  deep teal + mustard, Saira Condensed headlines, piston-badge logo (option B) (`public/brand/`, options in `brand/logo-options/`).
- The back end (leads, texts, follow-ups, AI drafts, admin inbox, Stripe, Connect sync) comes from the
  Junkyard Gold code base. See `CONNECT_INTEGRATION.md` for the Connect lead sync.

## Run it locally

```bash
npm install
cp .env.example .env              # then set ADMIN_PASSWORD and SESSION_SECRET
docker compose -p jup up -d       # local Postgres on port 5434
npx prisma migrate deploy
npm run dev                       # http://localhost:3000 · staff inbox: /admin
```

With no keys in `.env` everything runs in **demo mode**: texts are simulated and shown only in the inbox,
emails are skipped, AI drafts use a template, and "Buy" asks the customer to call or text.

## Catalog (same units, photos and prices as the supplier store)

```bash
python3 -I scripts/scrape_aps.py data/aps-raw                                  # resumable; ~80k products, rate-limited
python3 -I scripts/normalize_catalog.py data/aps-raw data/catalog public/img/catalog
npx tsx scripts/import-catalog.ts data/catalog                                 # replaces catalog listings, keeps hand-added ones
```

- Each listing keeps its real units (mileage + price) in `Part.units`; the product page lets the customer pick one.
- Public stock numbers are `JU-xxxxxx` (derived from the supplier id). Supplier ids/SKUs are stored only in
  `Part.sourceId` / `Part.sourceSkus` for staff fulfilment and never rendered on public pages.
- Used units show the JUP **3-month** warranty; remanufactured units keep their stated warranty.
- Stock photos are copied to `public/img/catalog/` with neutral file names (one per make + part type) and labeled "Example photo".

## Lead flow

Quote forms (home, product "firm delivered price" stepper, get-a-quote, search) → `POST /api/leads` → lead saved
(`JU-` ref) → instant text + follow-ups at 3 h / 1 day / 3 days (10 AM–8 PM ET, a reply cancels the rest) →
email alert to `NOTIFY_TO` → optional staff text → optional Connect sync. Website text links are prefilled with
"Hi Junkyard Used Parts, …" so inbound texts from the site are recognised as leads.

## Before going live

Fill in `.env` on the server: `DATABASE_URL`, `SITE_URL=https://junkyardusedparts.com`, `ADMIN_PASSWORD`,
`SESSION_SECRET`, RingCentral credentials for (847) 929-8958, SMTP for support@JunkyardUsedParts.com,
Stripe keys, optional `NEXT_PUBLIC_GTM_ID`, `ANTHROPIC_API_KEY`, `CONNECT_LEAD_*`.
`docker-compose.prod.yml` uses its own project, container and volume names (`junkyard_used_parts`, `jup_app`), so it
can share a VPS with other sites behind Traefik.

## Where things live

- `src/lib/business.ts` — name, phones, address, hours, warranty (change once, updates everywhere)
- `src/lib/collections.ts` — make-group collections + imported collections (`/collections/[slug]`)
- `src/app/api/fit` — Year → Make → Model → Spec finder over the catalog
- `src/components/fit-finder.tsx`, `quote-stepper.tsx`, `unit-picker.tsx`, `site-chrome.tsx`
- `src/app/sitemap.ts` — split sitemaps (`/sitemap/0.xml` site pages, `/sitemap/1..n.xml` products), listed in robots.txt
