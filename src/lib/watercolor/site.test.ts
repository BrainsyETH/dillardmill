import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { getReservationUrl, getUnitUrl } from "@/lib/utils/slugToUrl";
import { publishedUnits } from "@/lib/content/property";
import { currentMarker, mapUnits } from "@/lib/map/map-units";
import nextConfig from "../../../next.config";
import { FARM_NIGHTS } from "@/lib/booking/farm-rates";
import { getPolicies } from "@/lib/stays/policies";
import type { RentalUnit } from "@/lib/stays/types";
import { getAllUnits } from "@/lib/stays/queries";
import { guestPaths, servePage } from "./site";

vi.mock("@/lib/stays/policies", () => ({ getPolicies: vi.fn(async () => null) }));
vi.mock("@/lib/stays/queries", async () => {
  const { publishedUnits } = await import("@/lib/content/property");
  return { getAllUnits: vi.fn(async () => publishedUnits) };
});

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

/** Every stay as /admin has it, with these changes. */
const stays = (changes: Partial<RentalUnit>) =>
  vi.mocked(getAllUnits).mockResolvedValue(publishedUnits.map((u) => ({ ...u, ...changes })));

describe("Guest site", () => {
  it("keeps the site inventory, menu, search, files and routes in sync", async () => {
    // The migration record keeps two pages that are now part of Things to do.
    const merged = ["/our-place", "/local-attractions"];
    const pages = Object.values(sources.pages).map((page) => page.path)
      .filter((path) => !merged.includes(path)).concat("/things-to-do", "/weddings", "/before-you-arrive");
    expect(pages).toHaveLength(31);
    for (const path of [...merged, "/the-area", "/the-area/floating-outfitters"]) {
      expect((await nextConfig.redirects!()).some((r) => r.source === path), path).toBe(true);
    }
    expect(new Set(guestPaths)).toEqual(new Set([...pages, "/search"]));
    const services = ["/availability", "/contact", "/inquire", "/reviews", "/map"];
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
      expect([file, grid, file.replace(".webp", "-m.webp")].some((f) => assets.has(f)), file).toBe(true);
    }
  });

  it("shows each new photo once under the right stay or gathering filter", async () => {
    const photos = await render("/photos");
    const listings = [
      ["/weddings", "3", ["barn-dance-floor", "barn-wagon-wheels", "barn-stage"]],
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
      const url = getReservationUrl(slug.current);
      expect(page.includes(url + "#stay-request") || page.includes(`action="${url}"`), url).toBe(true);
    }
  });

  it("leads each stay with this site's dates and keeps Airbnb for the three individual stays", async () => {
    const order = (page: string) =>
      [...page.matchAll(/<a class="(outline|textlink)" href="[^"]*">(Request dates|Book via Airbnb|Book via Hipcamp)<\/a>/g)]
        .map((m) => m[1] + ":" + m[2]);
    const row = ["outline:Request dates", "textlink:Book via Airbnb", "textlink:Book via Hipcamp"];
    for (const slug of ["cozy-cottage", "original-airstream", "the-sebastian"]) {
      expect(order(await render(getUnitUrl(slug))), slug).toEqual([...row, ...row]);
    }
    // The Farm is booked here only.
    for (const path of guestPaths) expect(await render(path), path).not.toContain('href="https://www.airbnb.com/rooms/44360355"');
    expect(readFileSync("public/watercolor/catalog.mjs", "utf8")).not.toContain("44360355");
  });

  it("shows each stay's nightly rate, and the rate in /admin when it differs", async () => {
    for (const [slug, rate] of [["cozy-cottage", 149], ["original-airstream", 129], ["the-sebastian", 129]] as const) {
      const page = await render(getUnitUrl(slug));
      expect(page).toContain(`$${rate} / night</div>`);
      expect(page).toContain(`"price":"${rate}"`);
    }
    for (const path of ["/", "/lodging"]) {
      const page = await render(path);
      expect(page.match(/\$149 \/ night<\/div>/g), path).toHaveLength(1);
      expect(page.match(/\$129 \/ night<\/div>/g), path).toHaveLength(2);
    }
    // The map tour finds each rate by the stay's page address.
    const catalog = readFileSync("public/watercolor/catalog.mjs", "utf8");
    const rates = JSON.parse((await render("/")).match(/id="rates">([^<]+)</)![1]);
    expect(Object.keys(rates)).toHaveLength(3);
    for (const path of Object.keys(rates)) expect(catalog).toContain(`"https://www.dillardmill.com${path}"`);
    const season = (pricePerNight: number, endDate: string) => ({ season: "s", startDate: "2020-01-01", endDate, pricePerNight });
    stays({ basePrice: 160, seasonalPricing: [season(190, "2099-12-31"), season(89, "2020-02-01")] });
    expect(await render("/cozycottage")).toContain("From $160 / night</div>");
    stays({ seasonalPricing: [season(89, "2020-02-01")] });
    expect(await render("/cozycottage")).toContain(">$149 / night</div>");
    vi.mocked(getAllUnits).mockResolvedValue(publishedUnits);
    for (const path of guestPaths) expect(await render(path), path).not.toContain("{{");
  });

  it("estimates the farm from the published rates", async () => {
    const page = await render("/book-the-farm");
    const estimates = JSON.parse(page.match(/data-estimates="([^"]+)"/)![1].replaceAll("&quot;", '"'));
    expect(estimates).toHaveLength(50);
    expect(estimates[23]).toBe("$3,000 for 2 nights, 24 guests");
    expect(page).toContain(`data-nights="${FARM_NIGHTS}"`);
    const rates = await render("/booking-request");
    for (const text of ["$1,600</span>", "$100 <span>/ person", "$40 <span>/ person"]) expect(rates).toContain(text);
  });

  it("counts visits without dates, group sizes or booking codes", () => {
    const calls: unknown[][] = [];
    const window = { va: (...args: unknown[]) => calls.push(args) };
    const document = { addEventListener() {} };
    new Function("window", "document", "location", readFileSync("public/watercolor/stats.js", "utf8"))(
      window, document, { hostname: "localhost" },
    );
    const clean = calls[0][1] as (e: { type: string; url: string }) => { url: string };
    for (const [from, to] of [
      ["/lodging/cozy-cottage?checkIn=2027-05-07&guests=2#stay-request", "/lodging/cozy-cottage"],
      ["/booking/confirmation/PV-SECRET1", "/booking/confirmation"],
      ["/?utm_source=news&email=a@b.c", "/?utm_source=news"],
    ]) expect(clean({ type: "pageview", url: "https://x.test" + from }).url).toBe("https://x.test" + to);
  });

  it("updates only the stale cottage configuration on the aerial map", () => {
    const cottage = mapUnits.find((m) => m.id === "cozy-cottage")!;
    expect(cottage.beds).toBe("1 full bed and a futon");
    const old = { ...cottage, beds: "2 Double Beds" };
    expect(currentMarker(old)).toEqual(cottage);
    for (const m of [{ ...old, id: "other" }, { ...old, beds: "New description" }]) {
      expect(currentMarker(m)).toBe(m);
    }
    const cafe = { ...mapUnits.find((m) => m.id === "multi-purpose-cafe")!, bookingUrl: "https://www.airbnb.com/rooms/44360355" };
    expect(currentMarker(cafe).bookingUrl).toBeUndefined();
  });

  it("separates dinner and lodging limits from barn inquiries and retains the park buttons", async () => {
    const farm = await render("/book-the-farm");
    const rates = await render("/booking-request");
    expect(farm).toContain('id="barn-details"');
    expect(farm).toContain("17 beds");
    for (const page of [farm, rates]) {
      expect(page).toMatch(/50 guests can stay overnight/i);
      expect(page).toContain("TT Café seats 30 for dinner");
    }
    expect(farm).toContain('id="stay-request" action="/lodging/book-the-farm"');
    expect(rates).toContain('href="/lodging/book-the-farm#stay-request"');
    expect(rates).not.toContain("Ask for fee");
    expect(rates).toContain("$20 each / day");
    expect(rates).toContain("Included for weddings");
    expect(farm).toContain("Included for weddings; for other gatherings, ask us for a price.");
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

  it("compares every stay on Lodging and searches dates from it", async () => {
    const page = await render("/lodging");
    for (const { slug } of publishedUnits) expect(page).toContain(`href="${getUnitUrl(slug.current)}"`);
    for (const path of ["/tt-cafe", "/tiny-cabins", "/sherman-argosy"]) expect(page).toContain(`class="roomcard" href="${path}"`);
    expect(page).toContain('class="datebar" action="/availability"');
    expect(page.match(/outdoor tub/g)).toHaveLength(2);
  });

  it("shows the fees and policies from /admin, and nothing for a policy that isn't written", async () => {
    const paths = ["/cozycottage", "/book-the-farm", "/weddings", "/booking-request", "/before-you-arrive"];
    for (const path of paths) expect(await render(path), path).not.toContain("Cancellation policy</summary>");
    vi.mocked(getPolicies).mockResolvedValue({
      cancellationPolicy: "Full refund\n\nuntil <7 days> before", houseRules: "No smoking",
      checkInTime: "3 PM", checkOutTime: "11 AM", taxed: true,
    });
    stays({ cleaningFee: 40, maxPets: 2 });
    for (const path of paths) expect(await render(path), path).toContain("<p>Full refund</p><p>until &lt;7 days&gt; before</p>");
    expect(await render("/cozycottage")).toContain("$40 cleaning fee · Pets $50 each, up to 2 · Plus tax");
    const arrive = await render("/before-you-arrive");
    expect(arrive).toContain("No smoking");
    expect(arrive).toContain("Check in from 3 PM. Check out by 11 AM.");
    vi.mocked(getPolicies).mockResolvedValue(null);
    vi.mocked(getAllUnits).mockResolvedValue(publishedUnits);
  });

  it("gives couples the capacity, the price and a request form", async () => {
    const page = await render("/weddings");
    for (const text of ["100 guests", "50 overnight", "$5,400 for 2 nights, 50 overnight and 50 day guests for one day", "$20 each per day"]) {
      expect(page).toContain(text);
    }
    const form = page.match(/<form class="datebar eventbar"[\s\S]*?<\/form>/)?.[0];
    for (const name of ["event", "eventDate", "guests", "dayGuests"]) expect(form).toContain(`name="${name}"`);
    for (const [line, amount] of [["base", "1,600"], ["tier1", "2,000"], ["tier2", "800"], ["day", "1,000"], ["total", "5,400"]]) {
      expect(page).toContain(`data-line="${line}">$${amount}<`);
    }
  });

  it("lets a guest with dates open a stay's photos instead of redirecting past them", async () => {
    const withDates = (await nextConfig.redirects!()).filter((r) => r.has?.some((h) => h.key === "checkIn"));
    expect(withDates.map((r) => r.source)).toEqual(["/booking-request"]);
  });

  it("follows the pet rules in /admin", async () => {
    expect(await render("/cozycottage")).toContain("One pet, $50");
    for (const path of ["/book-the-farm", "/booking-request", "/before-you-arrive", "/tt-cafe"]) {
      expect(await render(path), path).toContain("Pets $50 each, up to 5");
    }
    stays({ petFee: 0, maxPets: 1 });
    expect(await render("/cozycottage")).toContain("One pet, free");
    stays({ petsAllowed: false });
    for (const path of ["/cozycottage", "/book-the-farm"]) {
      const page = await render(path);
      expect(page, path).toContain("No pets");
      expect(page, path).not.toContain("$50");
    }
    vi.mocked(getAllUnits).mockResolvedValue(publishedUnits);
  });

  it("drops the price, cards and booking buttons of a hidden stay", async () => {
    vi.mocked(getAllUnits).mockResolvedValue(publishedUnits.filter((u) => u.slug.current !== "cozy-cottage"));
    for (const path of guestPaths) {
      const page = await render(path);
      expect(page, path).not.toMatch(/\$149|href="\/lodging\/cozy-cottage|rooms\/29332611|sites\/374668|<!--\/?(no-)?stay/);
    }
    const page = await render("/cozycottage");
    expect(page).toContain("Part of Book the Farm");
    expect(page).not.toContain('"price"');
    expect(await render("/lodging")).not.toContain('staycard"><a href="/cozycottage"');
    expect(Object.keys(JSON.parse((await render("/")).match(/id="rates">([^<]+)</)![1]))).not.toContain("/cozycottage");
    vi.mocked(getAllUnits).mockResolvedValue(publishedUnits.filter((u) => u.isWholeProperty));
    expect(await render("/lodging")).not.toContain("Individual stays");
    expect(await render("/book-the-farm")).not.toContain("Just a few of you?");
    vi.mocked(getAllUnits).mockResolvedValue(publishedUnits);
    expect(await render("/cozycottage")).not.toMatch(/<!--|Part of Book the Farm/);
    expect(await render("/book-the-farm")).toContain("Individual stays from $129 / night");
  });

  it("uses one name for checking dates", async () => {
    for (const path of guestPaths) {
      expect(await render(path), path).not.toMatch(/Check dates|Plan your weekend|Ask about dates|Find dates|View listing/);
    }
  });

  it("rejects unlisted and malformed article paths", async () => {
    for (const path of ["/thoughts/not-a-post", "/thoughts/../../header", "__proto__"]) {
      expect((await servePage(path)()).status).toBe(404);
    }
  });
});
