import { readFileSync } from "node:fs";
import { join } from "node:path";
import { publishedUnits } from "@/lib/content/property";
import { generateVacationRentalSchema } from "@/lib/schema";
import { generateLocalBusinessStructuredData, siteConfig } from "@/lib/seo";
import {
  FARM_BASE, FARM_BASE_GUESTS, FARM_DAY_GUEST, FARM_EVENT_MAX, FARM_MAX_GUESTS, FARM_TIERS,
  farmEstimate, farmEstimateText, wholeDollars,
} from "@/lib/booking/farm-rates";
import { getPolicies } from "@/lib/stays/policies";
import { getUnitBySlug } from "@/lib/stays/queries";
import { nightlyRate } from "@/lib/stays/rates";
import { getUnitUrl } from "@/lib/utils/slugToUrl";
import { directory, header, footer } from "./shell";
import pages from "./pages.json";

export const guestPaths = Object.keys(pages);
const escape = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const mapHead = `
  <link rel="preload" href="/watercolor/images/grounds.webp" as="image">
  <link rel="preload" href="/watercolor/fonts/bodoni-moda.woff" as="font" crossorigin>
  <link rel="modulepreload" href="/watercolor/catalog.mjs">
  <link rel="modulepreload" href="/watercolor/places.mjs">
  <link rel="modulepreload" href="/watercolor/map-layout.mjs">
  <script type="module" src="/watercolor/tour.mjs"></script>`;

const paragraphs = (text: string) =>
  text.trim().split(/\n\s*\n/).map((p) => `<p>${escape(p.trim()).replace(/\n/g, "<br>")}</p>`).join("");
const petFee = (fee: number | undefined, max: number) =>
  max === 1 ? `One pet, ${wholeDollars(fee || PET_FEE)}` : `Pets ${wholeDollars(fee || PET_FEE)} each, up to ${max}`;
const fold = (title: string, text: string | null | undefined) =>
  text?.trim() ? `<details class="fold"><summary>${title}</summary><div>${paragraphs(text)}</div></details>` : "";
// Used until /admin has a pet fee: dollars for each pet a stay, and the limits.
const PET_FEE = 50;
const MAX_PETS: Record<string, number> = { "cozy-cottage": 1 };

/**
 * Fill the prices and policies in a page. Nightly rates, fees and policies come
 * from /admin, the farm's rates from farm-rates.ts. A policy that isn't written
 * yet leaves nothing on the page.
 */
async function fillPrices(body: string) {
  if (!body.includes("{{")) return body;
  const rates: Record<string, string> = {};
  const fees: Record<string, string> = {};
  const policies = /\{\{(fees:|cancellation|house-rules|check-in)/.test(body) ? await getPolicies() : null;
  for (const stay of publishedUnits) {
    const slug = stay.slug.current;
    if (stay.isWholeProperty || !(body.includes(`:${slug}}}`) || body.includes("{{rates}}"))) continue;
    const live = await getUnitBySlug(slug);
    const rate = nightlyRate(live ?? stay);
    if (rate) rates[slug] = rate;
    fees[slug] = [
      live?.cleaningFee && `${wholeDollars(live.cleaningFee)} cleaning fee`,
      petFee(live?.petFee, (live?.petFee && live.maxPets) || MAX_PETS[slug] || 2),
      policies?.taxed && "Plus tax",
    ].filter(Boolean).join(" · ");
  }
  const times = [
    policies?.checkInTime && `Check in from ${policies.checkInTime}.`,
    policies?.checkOutTime && `Check out by ${policies.checkOutTime}.`,
  ].filter(Boolean).join(" ");
  const values: Record<string, string> = {
    cancellation: fold("Cancellation policy", policies?.cancellationPolicy),
    "house-rules": fold("House rules", policies?.houseRules),
    "check-in": times && `<p>${escape(times)}</p>`,
    // The map tour looks a stay up by the address of its page.
    rates: JSON.stringify(Object.fromEntries(
      Object.entries(rates).map(([slug, rate]) => [getUnitUrl(slug), rate]),
    )),
    "farm-base": wholeDollars(FARM_BASE),
    "farm-tier-1": wholeDollars(FARM_TIERS[0].perGuest),
    "farm-tier-2": wholeDollars(FARM_TIERS[1].perGuest),
    "farm-day-guest": wholeDollars(FARM_DAY_GUEST),
    "farm-event": escape(JSON.stringify({
      max: FARM_EVENT_MAX,
      dayGuest: FARM_DAY_GUEST,
      included: FARM_BASE_GUESTS,
      totals: Array.from({ length: FARM_MAX_GUESTS }, (_, i) => farmEstimate(i + 1)),
    })),
    "farm-event-estimate": farmEstimateText(FARM_MAX_GUESTS, FARM_EVENT_MAX - FARM_MAX_GUESTS)!,
    "farm-estimate": farmEstimateText(FARM_BASE_GUESTS)!,
    "farm-estimates": escape(JSON.stringify(
      Array.from({ length: FARM_MAX_GUESTS }, (_, i) => farmEstimateText(i + 1)),
    )),
  };
  return body.replace(/\{\{([^}]+)\}\}/g, (token, key: string) => {
    const value = key.startsWith("rate:") ? rates[key.slice(5)]
      : key.startsWith("fees:") ? fees[key.slice(5)] : values[key];
    if (value === undefined) throw new Error(`Unknown price ${token}`);
    return value;
  });
}

// These routes are pre-rendered documents. Only reviewed, checked-in HTML
// fragments can be selected. URL parameters never become file names or HTML.
export function servePage(path: string) {
  return async function GET() {
    if (!Object.hasOwn(pages, path)) return new Response(null, { status: 404 });
    const page = pages[path as keyof typeof pages];
    const file = readFileSync(join(directory, "pages", page.file + ".html"), "utf8");
    const home = path === "/";
    const nav = page.nav
      ? header.replace(`<a href="${page.nav}">`, `<a href="${page.nav}" aria-current="page">`)
      : header;
    const title = escape(page.title);
    const description = escape(page.description);
    const url = escape(new URL(path, siteConfig.url).href);
    const image = escape(new URL(
      file.match(/<img[^>]* src="(\/watercolor\/[^"]+\.webp)"/)?.[1] ?? siteConfig.ogImage,
      siteConfig.url,
    ).href);
    const unit = publishedUnits.find((stay) => getUnitUrl(stay.slug.current) === path);
    const body = await fillPrices(file);
    const live = unit && (await getUnitBySlug(unit.slug.current));
    const schema = unit ? generateVacationRentalSchema({ ...unit, basePrice: live?.basePrice ?? unit.basePrice }) : generateLocalBusinessStructuredData();
    const document = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#fcf2dc">
  <title>${title}</title>
  <meta name="description" content="${description}">
  ${path === "/search" ? '<meta name="robots" content="noindex">' : ""}
  <link rel="canonical" href="${url}">
  <link rel="icon" href="/icon.png">
  <meta property="og:type" content="${path.startsWith("/thoughts/") ? "article" : "website"}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${image}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${image}">
  <script type="application/ld+json">${JSON.stringify(schema).replaceAll("<", "\\u003c")}</script>
  <link rel="stylesheet" href="/watercolor/shell.css">
  <link rel="stylesheet" href="/watercolor/tour.css">
  <link rel="stylesheet" href="/watercolor/venue.css">
  <script defer src="/watercolor/stats.js"></script>
  <script defer src="/watercolor/venue.js"></script>${home ? mapHead : ""}
</head>
<body${home ? "" : ' class="interior"'}>
${home ? "" : nav}
${body}
${footer}
</body>
</html>`;
    return new Response(document, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  };
}
