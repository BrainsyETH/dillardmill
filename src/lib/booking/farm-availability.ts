import { getAllBookableUnits } from "./units";
import { isRangeFree } from "@/lib/db/availability";
import { syncUnitIfStale } from "@/lib/calendar/sync";

// An empty calendar without connected feeds is not evidence of a free weekend.
export async function farmAvailability(start: string, end: string): Promise<"clear" | "unknown" | "taken"> {
  try {
    const units = await getAllBookableUnits();
    const farm = units.find((u) => u.isWholeProperty && u.available && u.slug === "book-the-farm");
    if (!farm) return "unknown";
    const results = await Promise.all(units.map((u) => syncUnitIfStale(u, 15)));
    if (!(await isRangeFree(farm._id, start, end, units.map((u) => u._id)))) return "taken";
    if (results.flat().some((r) => !r.success) ||
        units.some((u) => !Object.values(u.icalUrls).some(Boolean))) return "unknown";
    return "clear";
  } catch {
    return "unknown";
  }
}
