import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getReservationUrl, getUnitUrl } from "@/lib/utils/slugToUrl";
import { publishedUnits } from "@/lib/content/property";
import { guestPaths, servePage } from "./site";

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
    expect(new Set(search.map(([url]) => url))).toEqual(new Set(pages));
    const assets = new Set<string>();
    for (const path of guestPaths) {
      const route = path.startsWith("/thoughts/") ? "/thoughts/[...slug]" : path;
      expect(existsSync("src/app/(site)" + (path === "/" ? "" : route) + "/route.ts"), path).toBe(true);
      const page = await render(path);
      expect(page.match(/<h1\b/g), path).toHaveLength(1);
      expect(page.includes('name="robots" content="noindex"')).toBe(path === "/search");
      expect(page).not.toMatch(/\b40 (?:private )?acres|2 double beds/i);
      const menu = page.match(/<dialog id="guide"[\s\S]*?<\/dialog>/)?.[0];
      const footer = page.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
      expect(footer, path).toBeDefined();
      for (const url of pages) {
        if (url === "/h4h" || url === "/gear" || url.startsWith("/gear/")) {
          for (const section of [menu, footer]) {
            expect(section, path).not.toContain('href="' + url + '"');
          }
        } else {
          expect(menu, path).toContain('href="' + url + '"');
        }
      }
      expect(menu + " " + footer, path).not.toMatch(
        /Pine Valley Gear|Hammocks for the Homeless|\bH[4F]H\b/i,
      );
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

  it("rejects unlisted and malformed article paths", async () => {
    for (const path of ["/thoughts/not-a-post", "/thoughts/../../header", "__proto__"]) {
      expect((await servePage(path)()).status).toBe(404);
    }
  });
});
