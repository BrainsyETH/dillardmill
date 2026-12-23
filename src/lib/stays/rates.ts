import type { RentalUnit } from "./types";
import { todayAtProperty } from "@/lib/booking/dates";

const dollars = (n: number) => `$${n.toLocaleString("en-US")}`;

/** The nightly prices a guest can still book: the base price and seasons that haven't ended. */
function nightlyPrices(unit: RentalUnit): number[] {
  if (!(unit.basePrice > 0)) return [];
  const today = todayAtProperty();
  return [
    unit.basePrice,
    ...(unit.seasonalPricing ?? [])
      .filter((s) => s.pricePerNight > 0 && !(s.endDate < today))
      .map((s) => s.pricePerNight),
  ];
}

/** "$129 / night", or "From $129 / night" when some seasons cost more. */
export function nightlyRate(unit: RentalUnit): string | null {
  const prices = nightlyPrices(unit);
  if (!prices.length) return null;
  const low = Math.min(...prices);
  return `${low === Math.max(...prices) ? "" : "From "}${dollars(low)} / night`;
}

/** "$129 / night" for the cheapest of several stays. */
export function lowestRate(units: RentalUnit[]): string | null {
  const prices = units.flatMap(nightlyPrices);
  return prices.length ? `${dollars(Math.min(...prices))} / night` : null;
}

/** The most pets a stay takes; checkout applies the same rule. */
export const petLimit = (unit: RentalUnit) => (unit.petsAllowed ? (unit.maxPets ?? 0) : 0);

/** "Pets $50 each, up to 2", "One pet, free" or "No pets". */
export function petRule(unit: RentalUnit): string {
  const max = petLimit(unit);
  if (max < 1) return "No pets";
  const fee = unit.petFee ? dollars(unit.petFee) : "free";
  if (max === 1) return `One pet, ${fee}`;
  return unit.petFee ? `Pets ${fee} each, up to ${max}` : `Pets free, up to ${max}`;
}
