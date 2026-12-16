import type { MetadataRoute } from "next";
import pages from "@/lib/watercolor/pages.json";
import { getAllUnits } from "@/lib/stays/queries";
import { getUnitUrl } from "@/lib/utils/slugToUrl";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://dillardmill.com"
  ).replace(/\/$/, "");
  const units = await getAllUnits();
  const routes = new Set([
    ...Object.keys(pages).filter((path) => path !== "/search"),
    "/the-area",
    "/the-area/floating-outfitters",
    "/map",
    "/reviews",
    "/contact",
    "/availability",
    ...units.map((u) => getUnitUrl(u.slug.current)),
  ]);
  return Array.from(routes, (path) => ({ url: new URL(path, base).href }));
}
