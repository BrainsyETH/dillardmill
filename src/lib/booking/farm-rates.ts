// The published rate for renting the whole farm. The Rates page, the estimate
// on Book the Farm and the request form all read it from here.
//
// This is an estimate for guests. Online card requests, when switched on for
// the Farm in /admin, are priced only by pricing.ts.

export const FARM_NIGHTS = 2;
export const FARM_BASE = 1600; // dollars, FARM_BASE_GUESTS or fewer
export const FARM_BASE_GUESTS = 10;
/** Dollars for each guest above the previous tier, for the whole stay. */
export const FARM_TIERS = [
  { upTo: 30, perGuest: 100 },
  { upTo: 50, perGuest: 40 }, // camping
];
export const FARM_MAX_GUESTS = FARM_TIERS[FARM_TIERS.length - 1].upTo;

export const wholeDollars = (n: number) => "$" + n.toLocaleString("en-US");

/** Dollars for a two-night stay, or null for a group we don't publish a rate for. */
export function farmEstimate(guests: number): number | null {
  if (!Number.isInteger(guests) || guests < 1 || guests > FARM_MAX_GUESTS) return null;
  let total = FARM_BASE;
  let from = FARM_BASE_GUESTS;
  for (const { upTo, perGuest } of FARM_TIERS) {
    total += Math.max(0, Math.min(guests, upTo) - from) * perGuest;
    from = upTo;
  }
  return total;
}

/** "$3,000 for 2 nights, 24 guests" */
export function farmEstimateText(guests: number): string | null {
  const total = farmEstimate(guests);
  if (total === null) return null;
  return `${wholeDollars(total)} for ${FARM_NIGHTS} nights, ${
    guests > FARM_BASE_GUESTS ? guests : `up to ${FARM_BASE_GUESTS}`
  } guests`;
}
