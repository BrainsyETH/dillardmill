// The published rate for renting the whole farm. The Rates page, the estimate
// on Book the Farm and the request form all read it from here.
//
// This is an estimate for guests. The Farm takes inquiries only, because
// pricing.ts cannot charge these tiers.

export const FARM_NIGHTS = 2;
export const FARM_BASE = 1600; // dollars, FARM_BASE_GUESTS or fewer
export const FARM_BASE_GUESTS = 10;
/** Dollars for each guest above the previous tier, for the whole stay. */
export const FARM_TIERS = [
  { upTo: 30, perGuest: 100 },
  { upTo: 50, perGuest: 40 }, // camping
];
export const FARM_MAX_GUESTS = FARM_TIERS[FARM_TIERS.length - 1].upTo;

/** Each day guest, per day. The barn is included for weddings only. */
export const FARM_DAY_GUEST = 20;
/** Everyone at an event, overnight and day guests together. */
export const FARM_EVENT_MAX = 100;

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

/** What each line of the price list comes to, in dollars. Null as for farmEstimate. */
export function farmLines(guests: number, dayGuests: number) {
  const lodging = farmEstimate(guests);
  if (lodging === null) return null;
  const upTo30 = farmEstimate(Math.min(guests, FARM_TIERS[0].upTo))!;
  const day = dayGuests * FARM_DAY_GUEST;
  return { base: FARM_BASE, tier1: upTo30 - FARM_BASE, tier2: lodging - upTo30, day, total: lodging + day };
}

/**
 * "$3,000 for 2 nights, 24 guests", or with day guests for one day,
 * "$5,400 for 2 nights, 50 overnight and 50 day guests".
 */
export function farmEstimateText(guests: number, dayGuests = 0): string | null {
  const total = farmEstimate(guests);
  if (total === null || !Number.isInteger(dayGuests) || dayGuests < 0) return null;
  if (guests + dayGuests > FARM_EVENT_MAX) return null;
  const party = guests > FARM_BASE_GUESTS ? guests : `up to ${FARM_BASE_GUESTS}`;
  return `${wholeDollars(total + dayGuests * FARM_DAY_GUEST)} for ${FARM_NIGHTS} nights, ${
    dayGuests ? `${party} overnight and ${dayGuests} day guest${dayGuests === 1 ? "" : "s"} for one day` : `${party} guests`
  }`;
}
