# GEO Audit Report: Junkyard Used Parts

**Audit date:** 2026-12-14
**URL:** https://junkyardusedparts.com/
**Business type:** E-commerce (used engines and transmissions)
**Pages analyzed:** 42
**Tool:** geo-seo-claude (commit 989cae0)

GEO (generative engine optimization) measures how easily AI assistants such as ChatGPT, Perplexity, Gemini and Google's AI answers can find, trust and quote a site.

## Executive summary

**Overall GEO score: 43/100 (Poor)**

AI crawlers can read everything, and the prices and policies are easy to quote. The score is low mainly because nothing outside the site confirms the business exists, which is normal for a site this new. The audit also found an urgent reliability problem: engine code pages can probably crash the site.

| Category | Score | Weight | Weighted |
|---|---|---|---|
| AI citability | 64 | 25% | 16.0 |
| Brand authority | 0 | 20% | 0.0 |
| Content E-E-A-T | 34 | 20% | 6.8 |
| Technical GEO | 75 | 15% | 11.3 |
| Schema and structured data | 44 | 10% | 4.4 |
| Platform optimization | 46 | 10% | 4.6 |
| **Overall** | | | **43** |

Scores are the auditors' judgment against the tool's rubric. The technical check gave 83. It was lowered to 75 here because the outage was confirmed and its likely cause reproduced. This score can't be compared with the 70/100 SEO score from 2026-12-11, which uses a different rubric.

"Verified" below means the finding was checked a second time against the live site, the code or the local catalog copy.

## Status after fixes (2026-12-14, live as 0cdf765)

- **Fixed:** 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 14, 15, 17, 19, 20, 21, 22, 23. Finding 1 is now confirmed: under the live server's 900 MB limit, the old version ran out of memory and was killed. The new one uses about 160 MB.
- **Owner answers:** stock comes from both the owner's yard and suppliers. All units are tested and freight is insured. The business has sold parts since 2022, so the "most claims we see" line stays.
- **Partly fixed:** 12. NHTSA is now cited for VIN facts; a named reviewer needs a real person.
- **Owner to do:** 5 (business profiles), then their links go in `BUSINESS.profiles`.
- **Left as is:** 13 (product page text), 16 (page caching), 18 (BMW grouping comes from the supplier's data; every order is VIN-checked).

## Critical

### 1. Engine code pages can probably take the site down (cause verified locally, crash not confirmed on the server)
- **What happened:** at about 16:15 UTC on Dec 14 the site returned 502 errors, then "404 page not found" on normal pages, for about 18 seconds. Two of the checks saw it. It came right after repeat visits to `/used-engines/code/5-4-triton` and `/used-engines/code/4-6-modular`. No deploy was running.
- **Cause:** `listingsForCode()` in `src/lib/codes.ts` loads every column of all 34,389 engines on each visit, then throws most of them away.
- **Measured locally:** one load peaks at about 914 MB, two at once at 1,565 MB and four at 2,394 MB. The live app is capped at 900 MB (`docker-compose.prod.yml`). The live server may manage memory differently, so the server's log is needed to confirm it ran out.
- **Why it matters:** these pages are in the sitemap, so Google and AI crawlers will visit them, and a 404 during a crash can tell a crawler the page is gone. Engine code pages take 3–8 seconds when not recently loaded. Transmission code pages use the same code on 46,183 listings.
- **Fix:** look up only the matching listings and only the fields the page shows. Then return 503 instead of 404 while the app is down, and add an uptime alert.

## High

### 2. 1,393 listings show the wrong turbo or supercharger spec (verified)
- 982 listings that say "w/o turbo" show "Aspiration: Turbocharged", 408 that say "w/o supercharged" show "Supercharged", and 3 that say "w/o Twin Turbo" show "Twin turbo".
- Examples: `/parts/2012-subaru-outback-legacy-used-engine-2-5l-w-o-turbo-at-cvt-federal-emissions-vin-c-6th-digit-sohc` and `/parts/1996-mitsubishi-3000-used-engine-3-0l-w-o-turbo-vin-j-8th-digit`.
- A buyer could order the wrong engine. **Fix:** `src/lib/spec-sheet.ts` line 22.

### 3. The site says every listing has a price and mileage, but 1 in 5 doesn't (verified)
- 15,797 of 80,572 available listings have no price, and 15,780 have no mileage.
- `/about`, `/our-process` and `/llms.txt` say each listing shows them. The FAQ admits some are call-for-price.
- All 24 cards at the top of both Ford engine code pages say "Call for price", although 322 of the 408 Ford and Lincoln 5.4L engines have prices. Unpriced units are stored as $0, so they sort first.
- **Fix:** list priced units first, and say "most listings".

### 4. The site contradicts itself about who holds the stock
- "From Our Yard to Your Shop", "before anything leaves the yard" and "Shop the whole yard" sit alongside "Options available through our supplier network" on 7 of 8 product pages checked. `/contact` calls the address a mailing address.
- An assistant could describe the business either way. **Fix:** the owner confirms which is true, then one wording is used everywhere.

### 5. Nothing outside the site confirms the business
- No matching result on Wikipedia, Wikidata, YouTube or BBB. A search across LinkedIn, Yelp, Facebook and Trustpilot found nothing, though that isn't conclusive. Reddit and Google blocked the check, so they are unknown.
- The site links to no profiles of its own. One search tool's summary questioned the business because 904 is a Jacksonville area code and the address is in Bradenton.
- **Fix (owner):** Google Business Profile if eligible, Bing Places, BBB, LinkedIn and YouTube, all with the same name, address and phone. Then link them from the site.

### 6. The logo in the structured data is missing (verified)
- All 42 pages point search engines to `/brand/jg-mark.png`, which returns 404. **Fix:** use `/icon.png`, which works.

### 7. Claims that need proof or removal
- "Most claims we see trace back to installation" (warranty guide): the site has only just opened.
- Units are checked for "compression or shift quality" (home and product pages): `/our-process` lists only cracks, leaks and missing parts.
- Freight is "insured" (home): the shipping policy doesn't mention insurance.
- "Each price is a real unit" (home FAQ): many listings share an identical price and mileage. On `/used-engines/hyundai/accent`, 22 priced cards have only 9 different price and mileage pairs.

### 8. The install guide can lead buyers to void the warranty
- `/guides/replacement-engine-install-steps` is written for "DIY installers and shops", but the warranty requires a licensed shop or ASE-certified technician. The guide mentions this only at the end.
- It advises a new timing belt and gaskets, while the warranty excludes units "taken apart, modified" without written approval.
- **Fix:** put the installer rule at the top, and list the allowed service work in the warranty.

## Medium

9. **Delivery time in product data is too fast (verified).** It adds up to 3–7 days; the policy says 5–7.
10. **The mileage guide gives no numbers.** Its title asks "How many miles is too many?" and the page never answers. Open with a short answer and a table by vehicle age.
11. **The price guide is the best page for AI to quote, but it isn't explained.** Say how "typical" is worked out, what is counted, and the date. It shows 993 Honda engines while the Honda page shows 1,116.
12. **The guides have no named expert and no sources.** Add a real reviewer, if there is one who agrees, and cite sources such as NHTSA for VIN facts.
13. **Product pages are mostly the same text.** 69–82% of each sampled product page's wording appears on all 8. Shorten the repeated policy text.
14. **Every sitemap date is Dec 13.** Each catalog import marks every listing as changed. Update only the ones that changed.
15. **No IndexNow.** It tells Bing about new and changed pages quickly.
16. **Public pages are never cached,** so every visit is built from scratch.
17. **The business is labelled as a walk-in store** (`AutoPartsStore`). `OnlineStore` fits better, because there's no counter pickup.
18. **Doubtful fitment grouping.** The 2013 BMW 335is transmission page lists 6- and 8-speed automatics and AWD units. Check these against the source data.

## Low

19. Repeated make in some names, such as "Ram Ram 1500" or "Ford Ford F450": the ten most affected models alone cover 321 listings (verified).
20. Stray labels in 18 model names, such as "Accord used" and "Ford F150 Reman" (verified).
21. The FAQ says the VIN shows the transmission type. A standard VIN often doesn't.
22. "Photos before you pay" (FAQ) versus "before it ships" (product page).
23. Guide titles run 83–103 characters and may be cut off in results.

## What already works

- All 10 AI and search crawlers tested got full pages. These were imitated from one address, so blocking by IP address wasn't tested.
- Text is in the page itself, so crawlers don't need to run scripts.
- Redirects, real 404 pages and page addresses are correct. All 20 sitemap pages sampled work.
- On the 8 product pages checked, the price, mileage, Stock No. and warranty in the structured data match the page.
- Phone numbers, hours, warranty length, delivery time and return rules agree across the policy pages.
- Best passages to quote: the VIN position table, the warranty "At a glance" table and the price guide.

## Action plan

**Now**
- [ ] Fix the engine code page lookup (1)
- [ ] Fix the turbo and supercharger labels (2)

**Week 1: accuracy**
- [ ] List priced units first and correct the "every listing" wording (3)
- [ ] Fix the logo link and delivery time (6, 9)
- [ ] Owner: confirm the stock, testing and insurance wording (4, 7)

**Week 2: presence**
- [ ] Owner: create the business profiles (5), then link them
- [ ] Verify Bing Webmaster Tools and add IndexNow (15)

**Week 3: content**
- [ ] Rewrite the mileage guide, explain the price guide, fix the install guide (8, 10, 11)

**Week 4: speed and trust**
- [ ] Cache public pages and correct sitemap dates (14, 16)
- [ ] Owner: real unit photos, a named reviewer, and genuine reviews as orders complete (12)

## Limits

- The AI assistants were not asked about the site directly, so this measures readiness, not actual mentions.
- Core Web Vitals were not measured in this audit.
- The site appeared in none of the audit's web searches, but that tool isn't Google or Bing. Use Search Console and Bing Webmaster Tools for index status.

## Appendix: pages analyzed

| URL | Title | Words |
|---|---|---|
| / | Used Engines & Transmissions for Sale | 1598 |
| /about | About Us | 365 |
| /our-process | How It Works: Ordering a Used Engine or Transmission | 326 |
| /get-a-quote | Get a Free Used Engine or Transmission Quote | 195 |
| /price-guide | Used Engine & Transmission Price Guide | 706 |
| /collections | All Collections: Used Engines & Transmissions | 1579 |
| /warranty | Warranty: Used Engines & Transmissions | 519 |
| /warranty-claim | Start a Warranty Claim | 159 |
| /shipping-returns | Shipping & Returns Policy | 444 |
| /faq | FAQ: Buying a Used Engine or Transmission | 1077 |
| /repair-shops | Used Engines & Transmissions for Repair Shops | 315 |
| /contact | Contact Us | 188 |
| /privacy | Privacy Policy | 366 |
| /terms | Terms of Sale & SMS Policy | 496 |
| /collections/ford-engines | Used Ford, Lincoln & Mercury Engines for Sale | 1057 |
| /collections/gm-engines | Used Chevy, GMC & GM Engines for Sale | 1140 |
| /collections/dodge-ram-jeep-engines | Used Dodge, Ram, Jeep & Chrysler Engines for Sale | 1286 |
| /collections/asian-engines | Used Toyota, Honda, Nissan & Asian Engines for Sale | 1124 |
| /collections/european-engines | Used BMW, Mercedes, Audi & European Engines for Sale | 1110 |
| /collections/ford-transmissions | Used Ford, Lincoln & Mercury Transmissions for Sale | 1046 |
| /guides/replacement-engine-install-steps | Installing a replacement engine: the steps that protect the part and the warranty | 675 |
| /guides/replacement-transmission-install-steps | Installing a replacement transmission: a shop-floor checklist | 576 |
| /guides/vin-decoder-engine-code-lookup | Reading your VIN: how to look up the engine code before you order | 545 |
| /guides/used-rebuilt-remanufactured-engine-differences | Used, rebuilt or remanufactured: comparing your engine replacement options | 541 |
| /guides/used-engine-transmission-warranty-guide | Used engine warranty: what it covers, what it doesn't, and how to make a claim | 553 |
| /guides/used-engine-mileage-buying-guide | How many miles is too many? Judging mileage on a used engine or transmission | 495 |
| /used-engines/honda | Used Honda Engines for Sale from $550 | 1175 |
| /used-transmissions/honda | Used Honda Transmissions for Sale from $525 | 883 |
| /used-engines/code/5-4-triton | Used 5.4L Triton V8 Engines from $995 | 879 |
| /used-engines/code/4-6-modular | Used 4.6L Modular V8 Engines from $675 | 874 |
| /used-engines/hyundai/accent | Used Hyundai Accent Engines from $625 | 1698 |
| /used-engines/chevrolet/monte-carlo/2007 | Used 2007 Chevrolet Monte Carlo Engines from $725 | 684 |
| /used-transmissions/mercedes-benz/g63/2017 | Used 2017 Mercedes-Benz G63 Transmissions from $4,150 | 769 |
| /used-transmissions/bmw/335is/2013 | Used 2013 BMW 335Is Transmissions from $590 | 699 |
| /parts/2012-subaru-outback-legacy-used-engine-2-5l-w-o-turbo-at-cvt-federal-emissions-vin-c-6th-digit-sohc | 2012 Subaru Outback (Legacy) Used 2.5L Engine, 121K Miles | 1168 |
| /parts/1996-mitsubishi-3000-used-engine-3-0l-w-o-turbo-vin-j-8th-digit | 1996 Mitsubishi 3000 Used 3.0L Engine, 220K Miles | 984 |
| /parts/2024-ram-ram-1500-used-transmission-new-style-6-lug-wheel-at-8-speed-opt-8hp75-opt-dfr-4x2 | 2024 Ram Ram 1500 Used Transmission, 58K Miles | 1145 |
| /parts/2013-infiniti-m35h-used-transmission-at-m35h-hybrid-7-speed | 2013 Infiniti M35h Used Automatic Transmission, 93K Miles | 919 |
| /parts/2022-bmw-330e-used-transmission-at-awd | 2022 BMW 330e Used Transmission, 86K Miles | 949 |
| /parts/2012-kia-forte5-used-transmission-at-2-0l-sdn | 2012 Kia Forte5 Used Automatic Transmission, 95K Miles | 1091 |
| /parts/2001-isuzu-rodeo-used-engine-4-dr-3-2l-vin-w-8th-digit-6-cylinder | 2001 Isuzu Rodeo Used 3.2L Engine, 91K Miles | 1064 |
| /parts/2014-gmc-terrain-used-engine-3-6l-vin-3-8th-digit-opt-lfx | 2014 GMC Terrain Used 3.6L LFX Engine, 91K Miles | 1130 |
