import { readFileSync } from "node:fs";
import { join } from "node:path";
import { publishedUnits } from "@/lib/content/property";
import { generateVacationRentalSchema } from "@/lib/schema";
import { generateLocalBusinessStructuredData, siteConfig } from "@/lib/seo";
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

// These routes are pre-rendered documents. Only reviewed, checked-in HTML
// fragments can be selected. URL parameters never become file names or HTML.
export function servePage(path: string) {
  return async function GET() {
    if (!Object.hasOwn(pages, path)) return new Response(null, { status: 404 });
    const page = pages[path as keyof typeof pages];
    const body = readFileSync(join(directory, "pages", page.file + ".html"), "utf8");
    const home = path === "/";
    const nav = page.nav
      ? header.replace(`<a href="${page.nav}">`, `<a href="${page.nav}" aria-current="page">`)
      : header;
    const title = escape(page.title);
    const description = escape(page.description);
    const url = escape(new URL(path, siteConfig.url).href);
    const image = escape(new URL(
      body.match(/<img[^>]* src="(\/watercolor\/[^"]+\.webp)"/)?.[1] ?? siteConfig.ogImage,
      siteConfig.url,
    ).href);
    const unit = publishedUnits.find((stay) => getUnitUrl(stay.slug.current) === path);
    const schema = unit ? generateVacationRentalSchema(unit) : generateLocalBusinessStructuredData();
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
