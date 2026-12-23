// Selection rules for the guest calendar. Ranges are [start, end) — the end
// is a check-out day, so a new stay may check in on another stay's check-out
// day and check out on another stay's check-in day.

import { addDays, eachNight } from './dates';
import { MAX_NIGHTS } from './pricing';

export interface DateRange {
  start: string;
  end: string;
}

export function bookedNights(ranges: DateRange[]): Set<string> {
  const nights = new Set<string>();
  for (const r of ranges) for (const n of eachNight(r.start, r.end)) nights.add(n);
  return nights;
}

/** Latest possible check-out for a stay starting on checkIn. */
export function maxCheckOut(checkIn: string, booked: Set<string>): string {
  const limit = addDays(checkIn, MAX_NIGHTS);
  for (let d = checkIn; d < limit; d = addDays(d, 1)) {
    if (booked.has(d)) return d;
  }
  return limit;
}

export function canCheckIn(date: string, booked: Set<string>, minStay: number, today: string): boolean {
  if (date < today || booked.has(date)) return false;
  return maxCheckOut(date, booked) >= addDays(date, Math.max(1, minStay));
}

export function canCheckOut(date: string, checkIn: string, booked: Set<string>, minStay: number): boolean {
  return date >= addDays(checkIn, Math.max(1, minStay)) && date <= maxCheckOut(checkIn, booked);
}

/** How one day behaves in the guest calendar. */
export type DayState =
  | 'past' // before today
  | 'open' // a stay can start here
  | 'checkout' // a valid check-out for the check-in being completed
  | 'too-short' // after that check-in, but inside the minimum stay
  | 'checkout-only' // a stay cannot start here, but one can end here
  | 'unavailable'; // booked, or a gap too small for the minimum stay

/**
 * pendingCheckIn is the chosen check-in while the guest is still choosing a
 * check-out; leave it out when no dates, or both dates, are selected.
 */
export function dayState(
  date: string,
  booked: Set<string>,
  minStay: number,
  today: string,
  pendingCheckIn?: string,
): DayState {
  if (date < today) return 'past';
  if (pendingCheckIn && date > pendingCheckIn && date <= maxCheckOut(pendingCheckIn, booked)) {
    return canCheckOut(date, pendingCheckIn, booked, minStay) ? 'checkout' : 'too-short';
  }
  if (canCheckIn(date, booked, minStay, today)) return 'open';
  // The shortest stay ending here. If that one does not fit, no longer one does.
  const start = addDays(date, -Math.max(1, minStay));
  if (canCheckIn(start, booked, minStay, today) && canCheckOut(date, start, booked, minStay)) {
    return 'checkout-only';
  }
  return 'unavailable';
}
