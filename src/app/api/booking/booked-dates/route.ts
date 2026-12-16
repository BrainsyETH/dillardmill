import { NextRequest, NextResponse } from "next/server";
import { getBookableUnit } from "@/lib/booking/units";
import { getInventoryUnits } from "@/lib/booking/inventory";
import { getUnavailableRanges } from "@/lib/db/availability";
import { syncUnitIfStale } from "@/lib/calendar/sync";
import { farmOnlyRanges } from "@/lib/booking/weekends";
import { MAX_ADVANCE_DAYS, MAX_NIGHTS } from "@/lib/booking/pricing";
import { addDays, isIsoDate, todayAtProperty, nightsBetween } from "@/lib/booking/dates";

export const dynamic = "force-dynamic";

// Unavailable date ranges for one unit, for the guest calendar. Returns only
// start/end dates — never sources, names, or booking details.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const slug = params.get("unit");
  const today = todayAtProperty();
  const from = isIsoDate(params.get("from")) ? params.get("from")! : today;
  const to = isIsoDate(params.get("to"))
    ? params.get("to")!
    : addDays(from, 366);
  if (!isIsoDate(to) || from >= to || nightsBetween(from, to) > MAX_ADVANCE_DAYS + MAX_NIGHTS)
    return NextResponse.json({ error: "Invalid calendar window" }, { status: 400 });
  if (!slug)
    return NextResponse.json({ error: "unit is required" }, { status: 400 });

  try {
    const unit = await getBookableUnit(slug);
    if (!unit)
      return NextResponse.json({ error: "Unknown unit" }, { status: 404 });

    // Keep the calendar close to Airbnb even if the scheduled sync is slow.
    const inventory = await getInventoryUnits(unit);
    const refreshed = await Promise.all(inventory.map((u) => syncUnitIfStale(u, 15)));
    if (refreshed.flat().some((r) => !r.success))
      return NextResponse.json({ error: "Calendar temporarily unavailable" }, { status: 503 });
    const protectedDates = unit.isWholeProperty ? [] : await farmOnlyRanges(from, to);

    const ranges = await getUnavailableRanges(
      unit._id,
      from,
      to,
      inventory.map((u) => u._id),
    );
    return NextResponse.json(
      {
        minStay: unit.minStay ?? 1,
        ranges: [...ranges.map(({ start, end }) => ({ start, end })), ...protectedDates],
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Booked dates error:", error);
    return NextResponse.json(
      { error: "Failed to load availability" },
      { status: 500 },
    );
  }
}
