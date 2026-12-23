import { expect, it, vi } from "vitest";
import { mapUnits } from "@/lib/map/map-units";
import { publishedUnits } from "@/lib/content/property";
import { getAllUnits } from "@/lib/stays/queries";
import { GET } from "./route";

vi.mock("@/lib/db/map-markers", () => ({ getMapMarkers: vi.fn(async () => mapUnits) }));
vi.mock("@/lib/stays/queries", () => ({ getAllUnits: vi.fn() }));

it("keeps a hidden stay on the map without its booking link", async () => {
  const booking = async () => {
    const { markers } = await (await GET()).json();
    return Object.fromEntries(markers.map((m: { id: string; bookingUrl?: string }) => [m.id, !!m.bookingUrl]));
  };
  vi.mocked(getAllUnits).mockResolvedValue(publishedUnits);
  expect(await booking()).toMatchObject({ "cozy-cottage": true, "the-sebastian": true });
  vi.mocked(getAllUnits).mockResolvedValue(publishedUnits.filter((u) => u.slug.current !== "cozy-cottage"));
  expect(await booking()).toMatchObject({ "cozy-cottage": false, "the-sebastian": true });
});
