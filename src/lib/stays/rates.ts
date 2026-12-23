import type { RentalUnit } from "./types";

/** "$129 / night", or "From $129 / night" when some seasons cost more. */
export function nightlyRate(unit: RentalUnit): string | null {
  if (!(unit.basePrice > 0)) return null;
  const prices = [unit.basePrice, ...(unit.seasonalPricing ?? []).map((s) => s.pricePerNight)];
  const low = Math.min(...prices);
  return `${low === Math.max(...prices) ? "" : "From "}$${low.toLocaleString("en-US")} / night`;
}
