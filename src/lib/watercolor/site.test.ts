import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { getReservationUrl, getUnitUrl } from "@/lib/utils/slugToUrl";
import { publishedUnits } from "@/lib/content/property";
import { currentMarker, mapUnits } from "@/lib/map/map-units";
import { getUnitBySlug } from "@/lib/stays/queries";
import { guestPaths, leadWithDirectBooking, servePage } from "./site";

vi.mock("@/lib/stays/queries", () => ({ getUnitBySlug: vi.fn(async () => null) }));

const json = (name: string) => JSON.parse(readFileSync(name, "utf8"));
const search: string[][] = json("public/watercolor/pages.json");
const sources: {
  pages: Record<string, { path: string }>;
  assets: Record<string, { file: string }>;
} = json("docs/watercolor/content-sources.json");

async function render(path: string) {
  const response = await servePage(path)();
  expect(response.status, path).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/html");
  return response.text();
}

describe("Guest site", () => {
  it("keeps the site inventory, menu, search, files and routes in sync", async () => {
    const pages = Object.values(sources.pages).map((page) => page.path);
    expect(pages).toHaveLength(30);
    expect(new Set(guestPaths)).toEqual(new Set([...pages, "/search"]));
    const services = ["/availability", "/contact", "/inquire", "/reviews", "/map", "/the-area", "/the-area/floating-outfitters"];
    expect(new Set(search.map(([url]) => url))).toEqual(new Set([...pages, ...services]));
    for (const path of services) {
      expect(existsSync("src/app/(site)" + path + "/page.tsx"), path).toBe(true);
    }
    const assets = new Set<string>();
    for (const path of guestPaths) {
      const route = path.startsWith("/thoughts/") ? "/thoughts/[...slug]" : path;
      expect(existsSync("src/app/(site)" + (path === "/" ? "" : route) + "/route.ts"), path).toBe(true);
      const page = await render(path);
      expect(page.match(/<h1\b/g), path).toHaveLength(1);
      expect(page.includes('name="robots" content="noindex"')).toBe(path === "/search");
      expect(page).not.toMatch(/\b40 (?:private )?acres|2 double beds/i);
      const url = "https://app.dillardmill.com" + path;
      expect(page).toContain(`rel="canonical" href="${url}"`);
      expect(page).toContain(`property="og:url" content="${url}"`);
      const image = page.match(/property="og:image" content="([^"]+)"/)?.[1];
      expect(image).toMatch(/^https:\/\/app\.dillardmill\.com\//);
      expect(page).toContain(`name="twitter:image" content="${image}"`);
      expect(existsSync("public" + new URL(image!).pathname), image).toBe(true);
      const menu = page.match(/<dialog id="guide"[\s\S]*?<\/dialog>/)?.[0];
      const footer = page.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
      expect(footer, path).toBeDefined();
      for (const url of pages) {
        if (url === "/h4h" || url === "/gear" || url.startsWith("/gear/")) {
          for (const section of [menu, footer]) {
            expect(section, path).not.toContain('href="' + url + '"');
          }
        } else if (url === "/thoughts" || url.startsWith("/thoughts/")) {
          expect(menu, path).not.toContain('href="' + url + '"');
          expect(footer, path).toContain('href="/thoughts"');
        } else {
          expect(menu, path).toContain('href="' + url + '"');
        }
      }
      expect(menu + " " + footer, path).not.toMatch(
        /Pine Valley Gear|Hammocks for the Homeless|\bH[4F]H\b/i,
      );
      expect(page.match(/<a\b[^>]*>Plan a stay<\/a>/)?.[0], path).toContain('href="/book-the-farm"');
      for (const [, url] of page.matchAll(/(\/watercolor\/\S+-m\.webp) 960w/g)) assets.add(url);
      for (const [, url] of page.matchAll(/(?:src|href|action)="(\/[^"]*)"/g)) {
        const target = url.split(/[?#]/)[0];
        if (target === "/icon.png") {
          expect(existsSync("src/app/icon.png")).toBe(true);
        } else if (target.startsWith("/watercolor/")) {
          assets.add(target);
        } else if (!guestPaths.includes(target)) {
          const route = target.startsWith("/lodging/") ? "/lodging/[slug]" : target;
          expect(existsSync("src/app/(site)" + route + "/page.tsx"), target).toBe(true);
        }
      }
    }
    for (const url of assets) expect(statSync("public" + url).size, url).toBeGreaterThan(0);
    for (const { file } of Object.values(sources.assets)) {
      const grid = "/watercolor/collection/" + file.split("/").pop()?.replace(".webp", "-grid.webp");
      expect(statSync("public" + file).size).toBeGreaterThan(0);
      expect(assets.has(file) || assets.has(grid), file).toBe(true);
    }
  });

  it("shows each new photo once under the right stay or gathering filter", async () => {
    const photos = await render("/photos");
    const listings = [
      ["/book-the-farm", "3", ["barn-dance-floor", "barn-wagon-wheels", "barn-stage"]],
      ["/sherman-argosy", "2", ["sherman-bed", "sherman-deck", "argosy-queen", "argosy-twins"]],
    ] as const;
    for (const [path, topic, keys] of listings) {
      const listing = await render(path);
      for (const key of keys) {
        const link = 'href="/watercolor/images/' + key + '.webp"';
        expect(photos).toContain('data-topic="' + topic + '" ' + link);
        for (const page of [photos, listing]) {
          expect(page.split(link), key).toHaveLength(2);
          expect(page).toContain('/watercolor/collection/' + key + '-grid.webp');
        }
      }
    }
  });

  it("checks every map stop, photo, and label at phone and desktop sizes", () => {
    execFileSync(process.execPath, ["scripts/verify-watercolor.mjs"]);
  });

  it("retains the approved facts and the live booking and store destinations", async () => {
    expect(await render("/")).toContain("43 private acres");
    expect(await render("/book-the-farm")).toContain("1 full bed and a futon");
    expect(await render("/cozycottage")).toContain("full bed and premium futon sleeper");
    const rates = await render("/booking-request");
    expect(rates).toContain('href="/availability"');
    expect(rates).not.toContain("https://www.dillardmill.com/booking-request");
    expect(rates.match(/class="sleeps"/g)).toHaveLength(8);
    for (const path of guestPaths.filter((p) => p.startsWith("/gear/"))) {
      expect(await render(path)).toContain("https://www.dillardmill.com" + path);
    }
    for (const { slug } of publishedUnits) {
      const page = await render(getUnitUrl(slug.current));
      expect(page).toContain(getReservationUrl(slug.current) + "#stay-request");
    }
  });

  it("leads a listing with on-site dates only when that stay takes online requests", async () => {
    const order = (page: string) =>
      [...page.matchAll(/<a class="(outline|textlink)" href="[^"]*">(Check dates|Book via Airbnb|Book via Hipcamp)<\/a>/g)]
        .map((m) => m[1] + ":" + m[2]);
    for (const slug of ["cozy-cottage", "original-airstream", "the-sebastian"]) {
      const path = getUnitUrl(slug);
      const direct = getReservationUrl(slug) + "#stay-request";
      // Online requests off: the platform listing is the way to book.
      expect(order(await render(path)), slug).toEqual([
        "outline:Book via Airbnb", "textlink:Book via Hipcamp", "textlink:Check dates",
        "outline:Book via Airbnb", "textlink:Book via Hipcamp",
      ]);
      // Online requests on: both button rows lead with this site's calendar.
      vi.mocked(getUnitBySlug).mockResolvedValueOnce({ directBookingEnabled: true } as never);
      const page = await render(path);
      expect(order(page), slug).toEqual([
        "outline:Check dates", "textlink:Book via Airbnb", "textlink:Book via Hipcamp",
        "outline:Check dates", "textlink:Book via Airbnb", "textlink:Book via Hipcamp",
      ]);
      expect(page.match(new RegExp(`<a class="outline" href="${direct}">Check dates</a>`, "g")), slug).toHaveLength(2);
      expect(page).toContain(direct);
    }
    // The Farm has no platform listing, so its page is unchanged either way.
    const farm = readFileSync("src/lib/watercolor/pages/book-the-farm.html", "utf8");
    expect(leadWithDirectBooking(farm, "book-the-farm")).toBe(farm);
  });

  it("updates only the stale cottage configuration on the aerial map", () => {
    const cottage = mapUnits.find((m) => m.id === "cozy-cottage")!;
    expect(cottage.beds).toBe("1 full bed and a futon");
    const old = { ...cottage, beds: "2 Double Beds" };
    expect(currentMarker(old)).toEqual(cottage);
    for (const m of [{ ...old, id: "other" }, { ...old, beds: "New description" }]) {
      expect(currentMarker(m)).toBe(m);
    }
  });

  it("separates dinner and lodging limits from barn inquiries and retains the park buttons", async () => {
    const farm = await render("/book-the-farm");
    const rates = await render("/booking-request");
    expect(farm).toContain('id="barn-details"');
    expect(farm).toContain("17 beds");
    for (const page of [farm, rates]) {
      expect(page).toMatch(/50 guests can stay overnight/i);
      expect(page).toContain("TT Café seats 30 for dinner");
      expect(page).toContain("barn capacity");
      expect(page).toContain('href="/lodging/book-the-farm#stay-request"');
    }
    expect(rates.match(/Ask for fee/g)).toHaveLength(2);
    const mill = await render("/dillardmill");
    for (const link of ["historic-site/dillard-mill-state-historic-site",
      ...["dillard-mill", "trail", "fishing", "picnicking"].map((p) => "park/dillard-mill-hs/" + p)]) {
      expect(mill).toContain(`href="https://mostateparks.com/${link}"`);
    }
  });

  it("starts a farm request from the dates on Book the Farm", async () => {
    const form = (await render("/book-the-farm")).match(/<form class="datebar"[\s\S]*?<\/form>/)?.[0];
    expect(form).toContain('action="/lodging/book-the-farm"');
    for (const name of ["checkIn", "checkOut", "guests"]) expect(form).toContain(`name="${name}"`);
  });

  it("uses one name for checking dates", async () => {
    for (const path of guestPaths) {
      expect(await render(path), path).not.toMatch(/Plan your weekend|Ask about dates|Find dates|View listing/);
    }
  });

  it("rejects unlisted and malformed article paths", async () => {
    for (const path of ["/thoughts/not-a-post", "/thoughts/../../header", "__proto__"]) {
      expect((await servePage(path)()).status).toBe(404);
    }
  });
});
