# Pine Valley guest site

The watercolor map is the homepage of the Next.js application on app.dillardmill.com. Run `npm run dev` from the repository root and open `/`. No separate site build, external image host or database is needed for the illustrated pages. The app publishes its own canonical URLs, sitemap and social images on app.dillardmill.com. Squarespace retains the main domain.

## Editing the site

- The handlers in `src/app/(site)` use `src/lib/watercolor/site.ts` to render complete HTML documents at build time. The layout on these routes comes from the shared header, footer and page fragments in `src/lib/watercolor`. Only commit trusted, reviewed HTML. The shared navigation also appears around the React forms, directions and booking pages.
- For a new page, add a fragment, metadata in `src/lib/watercolor/pages.json`, the matching route, a menu link in `footer.html` and an entry in the search index `public/watercolor/pages.json`. Journal URLs come from the manifest. Check the sitemap and the search results after editing. Gear, product and H4H pages stay accessible from search and direct links. Keep them out of shared menus and footers.
- The map, fonts, styles, gallery thumbnails, photographs, illustrations, trail maps and printable checklist live in `public/watercolor`. The source inventory in [content-sources.json](content-sources.json) records the December 16, 2026 migration, including three photo substitutions. Several source URLs may resolve to one local file.
- Phones load a 960 px `-m.webp` copy of each large picture. When replacing a tour scene or a picture with a `srcset`, replace its `-m` copy as well.
- On tour stops, Previous and Next follow the walking order in `places.mjs`, within the map's current filter. Links in the middle of a stop lead to that place's own page, not to other stops.
- The illustrated page is the only description of a stay. `/lodging/[slug]` is its request step. Call every link to it "Check dates", and keep "Ask" for questions.
- The starting price on Book the Farm repeats the first rate in `booking-request.html`. Change both together.
- Use `npm test` for the route, source coverage, image, link and map checks. Run `node scripts/verify-watercolor.mjs` for just the map. To compare the inventory with a fresh copy of the public `/api/map-markers` response, pass the JSON file path to that command. Run `npm run typecheck` and `npm run build` before publishing.

## Booking and checkout

The editorial pages retain the live Squarespace booking form, Airbnb, Hipcamp, product and cart destinations. Their rates and product availability reflect the content snapshot. They do not issue quotes. The date search at `/availability` shows a whole-farm request first when a group is too large for an individual stay. Only the hosts can confirm barn capacity, barn rental and visitor fees. Keep 17 beds across eight stays, 50 overnight guests including camping, and 30 TT Café dinner seats separate.

Guest questions use `/inquire` and `/lodging/[slug]#stay-request`. When the database, Turnstile keys, app verification hostname or Resend credentials are missing, visitors can copy their trip summary to the original reservation form or use a prefilled email. The contact page also offers direct phone and email links. The external form does not accept an automatic prefill. Verify delivery with an authorized test before switching form ownership.

Legacy links carrying guest counts, dates, pets or a selected unit redirect to the appropriate form with the query intact. Native quotes and checkout still use the booking engine and its database.

Before any future move of the www domain, review all links back to Squarespace, including the booking form, cart and product pages. Those URLs currently depend on the separate store. No domain change is part of this release.

Things to do replaces Our Place, Local Attractions and The Area; Floating is the only outfitter list. Old addresses redirect in `next.config.ts`. `content-sources.json` keeps the original two pages as a migration record. Our Place’s photographs are now on Photos.

Stay pages, Book the Farm, Weddings, Rates and Before you arrive show the cancellation policy, house rules, check-in times and cleaning fees from `/admin`. A field left empty there shows nothing. `listingPhotos` in `content-sources.json` records the owner's photographs taken from their Airbnb listings.

## Property and photo notes

* The map names, capacity, amenities, links and marker identifiers in `public/watercolor/catalog.mjs` reflect the 14 visible markers on https://app.dillardmill.com/embed/property-layout on December 16, 2026. This is a local snapshot. Changes to production need a fresh check.
* TT Café is the Multi-Purpose Cafe on the production map. Its detail page is /tt-cafe. The owner confirmed 43 acres and one full bed plus a futon in Cozy Cottage. The aerial map also normalizes the old two-double-bed label when reading saved cottage markers.
* The watercolor uses a March aerial with a different perspective from the production photo. Positions in `public/watercolor/places.mjs` are normalized to the painted view. The tree canopy obscures part of the General Store. The two diamond signs mark the road toward nearby destinations. The map gives approximate positions for orientation.
* Photographs come from the Pine Valley farm walkthrough, supplied aerials, venue listings and the venue’s Instagram. The illustrations interpret the selected photographs. Use the paired photos for architectural details. Both original chapter links (#cabins and #airstreams) remain available in addition to individual stays.
* All 14 dots remain on the opening map. Phone layouts show six names at first. Zoom, keyboard focus or the directory filters reveal the other names. Desktop layouts show all 14 names. Farm photos include the entrance, pond, camping field, creek and surrounding valley.

## Photo review · December 16, 2026

Use the same photograph for each directory thumbnail and full-size reveal. When a room changes, update the watercolor from that exact view. Check shared amenities in the unit galleries too. The numbers below are local photo IDs in `public/watercolor/catalog.mjs`. Squarespace reuses photos across years, so a new upload can still show an old layout.

| Place | Lead | Reference |
| --- | --- | --- |
| Hippy Showers | 59 | Owner-confirmed [entrance](https://www.dillardmill.com/book-the-farm) with tractor, bottle wall and vertical lights. Use for all four shared-bath stays. The 2019 entrance on Our Place and the version with an overhead sign on Photos show other configurations. |
| TT Café | 21 | [Dining and sleeping space](https://www.dillardmill.com/tt-cafe), IMG_4973-EDIT, June 2025. The angle from the counter is photo 428. |
| Cozy Cottage | 23 | [Living room](https://www.dillardmill.com/cozycottage), IMG_3522. The matching [lodging](https://www.dillardmill.com/lodging) image has a January 2025 creation date. |
| Barn | 26 | [Loft](https://www.dillardmill.com/book-the-farm), IMG_2279, August 2024. Also used on the live map. The April 2020 exterior is dated in the gallery. |
| Huzzah Creek | 6 | [Private gravel bar](https://www.dillardmill.com/photos), June 2022, also on the live map. The June 2019 aerial shows the wider bend. Neither represents current river conditions. |
| Courtyard | 2 | [Main gallery](https://www.dillardmill.com/photos), IMG_0158, September 2023. |
| General Store | 30 | [Main gallery](https://www.dillardmill.com/photos), IMG_6676, July 2022. This is also the current map reference. |
| Tiny Cabins 1 and 2 | 13, 14 | [Cabin interiors](https://www.dillardmill.com/tiny-cabins), IMG_2314 and IMG_2308, August 2024. |
| Sebastian | 54 | [Deck and fire ring](https://www.dillardmill.com/sebastian), IMG_1298, also on the home page. |
| Sherman and Argosy | 37, 241 | [Individual exteriors](https://www.dillardmill.com/sherman-argosy), June 2022 DJI filename and April 2026 Argosy photo. |
| Original Airstream | 1 | [Full exterior](https://www.dillardmill.com/book-the-farm), same April 2023 shot used in the [unit listing](https://www.dillardmill.com/airstream). July 2026 posts confirm the covered deck and provide three more views. |
| Dillard Mill | 4 | [Mill at sunset](https://www.dillardmill.com/dillardmill), IMG_3001, also on the live map. |

Instagram stills 501 ([meadow](https://www.instagram.com/reel/DbJvy7gOlEZ/)) and 502–503 ([tub and covered deck](https://www.instagram.com/reel/Da-2yZ_RT31/)) use the venue’s July 23 and July 19 posts. These dates identify posts. Capture dates are unknown. The public [Facebook page](https://www.facebook.com/PineValleyDM) exposed branding only. No Facebook album photos could be verified. July flood footage and a November trailer repair post do not show finished guest spaces. Confirm any subsequent changes with the owner before replacing those views.

## Owner gallery additions · December 16, 2026

The full-size WebPs are unmodified owner photos. The 256 px and 640 px copies are for the tour and gallery thumbnails respectively. The lightbox retains each full composition. Display adjustments are in `tour.css`. Keep these additional photos separate from the paired watercolor references.

| Catalog | Source | Gallery |
| --- | --- | --- |
| 601 | IMG_9158.webp | The barn loft and open dance floor facing the stage |
| 602 | IMG_9187.webp | Wagon wheels and farm tools under the lights downstairs in the barn |
| 603 | IMG_9152.webp | A dog resting by the stage in the barn loft |
| 604 | IMG_9336.webp | The silver Sherman from the covered deck |
| 605 | IMG_9335.webp | The Sherman’s queen bed seen from the galley |
| 606 | IMG_9327.webp | The Argosy’s queen bed beside the curved windows |
| 607 | IMG_9328.webp | Looking through the Argosy’s galley toward the two twin beds |
