import { describe, expect, it } from "vitest";
import { groupNeedsFarm, matchesStay, parseStaySearch } from "./search";
import { addDays, todayAtProperty } from "./dates";
import type { RentalUnit } from "@/lib/stays/types";
const unit = {
  slug: { current: "cozy-cottage" },
  maxGuests: 4,
  minStay: 2,
  petsAllowed: true,
  maxPets: 1,
} as RentalUnit;
describe("stay search", () => {
  it("supports guest-only searches and excludes undersized stays", () => {
    const s = parseStaySearch({ guests: "5" });
    expect(s.error).toBeNull();
    expect(s.hasDates).toBe(false);
    expect(matchesStay(unit, s)).toBe(false);
  });
  it("leads with the farm only when party size rules out all individual stays", () => {
    const farm = { ...unit, isWholeProperty: true, maxGuests: 50 };
    const all = [unit, farm];
    for (const guests of ["5", "30", "50"]) {
      const search = parseStaySearch({ guests });
      expect(groupNeedsFarm(all, search)).toBe(true);
      expect(matchesStay(farm, search)).toBe(false);
    }
    for (const guests of ["4", "51"]) {
      expect(groupNeedsFarm(all, parseStaySearch({ guests }))).toBe(false);
    }
    const five = parseStaySearch({ guests: "5" });
    expect(groupNeedsFarm([unit], five)).toBe(false);
    expect(groupNeedsFarm([...all, { ...unit, maxGuests: 6 }], five)).toBe(false);
    expect(groupNeedsFarm(all, parseStaySearch({ guests: "4", pets: "2" }))).toBe(false);
  });
  it("respects minimum nights and pet capacity", () => {
    expect(
      matchesStay(
        unit,
        parseStaySearch({
          checkIn: addDays(todayAtProperty(), 5),
          checkOut: addDays(todayAtProperty(), 6),
        }),
      ),
    ).toBe(false);
    expect(matchesStay(unit, parseStaySearch({ pets: "2" }))).toBe(false);
  });
  it("rejects impossible or incomplete dates and invalid group counts", () => {
    expect(
      parseStaySearch({ checkIn: "2030-02-30", checkOut: "2030-03-04" }).error,
    ).toBeTruthy();
    expect(parseStaySearch({ checkOut: "2030-03-04" }).error).toBeTruthy();
    expect(parseStaySearch({ guests: "2.5" }).error).toBeTruthy();
  });
});
