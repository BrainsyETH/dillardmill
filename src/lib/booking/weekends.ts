import { sql } from "@/lib/db/client";
import { addDays, dbDate, eachNight, isIsoDate, nightsBetween } from "./dates";
import { MAX_ADVANCE_DAYS, MAX_NIGHTS } from "./pricing";

export const farmOnlyMessage =
  "These nights are reserved for Book the Farm. Try a Sunday through Thursday stay or choose another weekend.";

export async function farmOnlyRanges(from: string, to: string) {
  if (!isIsoDate(from) || !isIsoDate(to) || from >= to ||
      nightsBetween(from, to) > MAX_ADVANCE_DAYS + MAX_NIGHTS)
    throw new Error("Invalid calendar window");
  // Weekday-only searches need no exception lookup.
  const weekends = eachNight(from, to).filter((day) => new Date(day).getUTCDay() >= 5);
  if (!weekends.length) return [];
  const rows = await sql`SELECT night FROM farm_only_nights(${from}::date, ${to}::date)`;
  return rows.map(({ night }) => {
    const start = dbDate(night);
    return { start, end: addDays(start, 1) };
  });
}

export function isFriday(day: unknown): day is string {
  return isIsoDate(day) && new Date(day).getUTCDay() === 5;
}

export async function releasedWeekends(today: string) {
  const rows = await sql`SELECT friday FROM individual_weekends
    WHERE friday >= ${addDays(today, -1)} ORDER BY friday`;
  return rows.map((row) => dbDate(row.friday));
}
