# SEO re-audit: junkyardusedparts.com (2026-12-11, after fixes)

This audit ran nine fresh specialist checks on the live site after these deploys:
- e541db8 — "$0" prices, pagination canonicals, sitemap index
- cf21259 — indexing, structured data, 404 page, llms.txt, photos
- 5dfa21d — collection redirects, model summaries, popular-first listings, all-wheel-drive fitment

The weights are the same as in the first audit. The first audit is in SEO-AUDIT-2026-12-11.md.

## SEO Health Score: 70 / 100 (was 68)

| Category | Weight | Before | Now | Change and why |
|---|---|---|---|---|
| Technical SEO | 22% | 78 | 84 | No more "$0", pagination fixed, sitemap index, real 404 page, facet pages set to noindex |
| Content quality | 23% | 58 | 46 | The site didn't get worse. This auditor measured the text itself: product prose is 94–97% shared once names and numbers are swapped, model pages 88–99% |
| On-page SEO | 20% | 60 | 72 | Titles carry real prices, page N has its own title, the new 404 page has its own title. Product titles still leave out the transmission type, and listing headings repeat |
| Schema | 10% | 68 | 84 | shippingDetails, collection ItemList, guide dates, texting contact point, SearchAction. Product still has no image (on purpose: stock photos) |
| Performance (lab) | 10% | 95 | 96 | Homepage scores 100 (LCP 1.8 s, TBT 10 ms, CLS 0). Photos are 45% lighter |
| AI search readiness | 10% | 60 | 56 | llms.txt is live and the model summaries are quotable. There's no off-site presence yet (no sameAs, no brand mentions). The drop is within the margin between auditors |
| Images | 5% | 58 | 58 | The photos are still the same stock photo per make, with no srcset and no WebP |

Scored outside the weighted total: sitemap 62 (was 66), visual/mobile 84 (was 88), search experience 64 (was 58), e-commerce 58 (was 58).

**What the score says:** the technical, on-page and schema work all moved up. The total moved only 2 points because what's left is content and trust. Code can't add real unit photos, reviews, named people or a presence off the site.

## Google data (live)
- **Search Console:** the sitemap is processed with 0 errors. The homepage is "Submitted and indexed". Catalog and product pages are still "unknown to Google", which is normal for the first days. There are no clicks or impressions yet.
- **GA4 (property 569277993):** no sessions recorded yet. The tag went live today, and the reports run up to yesterday.

## New or remaining findings

### Decisions for the owner
1. **Unit ladders look made-up.** Many product pages offer several "units" in even steps. For example, a 2021 Camry 3.5L has 8 units running from 13K to 176K miles, with prices ending at exactly twice the lowest price, and 6 of the 8 are badged "Popular pick". About 46,700 listings have 2–10 such tiers, all from the supplier's catalog. If these are pricing tiers rather than individual units sitting in stock, say so on the page ("mileage and price options, sourced on order"), and give badges like "Popular pick" a real meaning. Both Google's quality raters and buyers read this as made-up data.
2. **Real unit photos, reviews and named people** are still the biggest gaps in E-E-A-T. They're unchanged from the owner to-do list.
3. **Off-site presence.** Create Business Profile and social pages and add them to sameAs. Short YouTube videos are the strongest signal for AI citations.

### Code fixes available
- Put the transmission type in product titles and H1s. Show the spec in listing-card headings so they don't repeat "2024 Toyota Camry" five times.
- Build a warranty-led page for "used transmission with warranty". The pages that rank pair inventory with the warranty terms.
- Add the "at a glance" summary to collection pages, which are still a bare grid.
- Add a year/make/model selector in the hero of the home and make pages.
- Images: serve WebP/AVIF with srcset, set fetchpriority on the homepage hero, and add width/height to hero images.
- Cache HTML (ISR or s-maxage) for catalog and product pages.
- Sitemap: `/sitemap-index.xml` duplicates `/sitemap.xml`. Point it to one or the other.
