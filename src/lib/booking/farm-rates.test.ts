import { describe, expect, it } from "vitest";
import { farmEstimate, farmEstimateText } from "./farm-rates";

describe("farm estimate", () => {
  it("follows the published tiers for a two-night stay", () => {
    for (const [guests, total] of [[1, 1600], [10, 1600], [11, 1700], [24, 3000], [30, 3600], [31, 3640], [50, 4400]]) {
      expect(farmEstimate(guests), String(guests)).toBe(total);
    }
  });

  it("gives no figure outside the published group sizes", () => {
    for (const guests of [0, -1, 51, 2.5, NaN]) expect(farmEstimate(guests)).toBeNull();
    expect(farmEstimateText(NaN)).toBeNull();
  });

  it("reads naturally on both sides of the base group", () => {
    expect(farmEstimateText(6)).toBe("$1,600 for 2 nights, up to 10 guests");
    expect(farmEstimateText(24)).toBe("$3,000 for 2 nights, 24 guests");
  });

  it("adds day guests at $20 for the day, up to 100 people in all", () => {
    expect(farmEstimateText(50, 50)).toBe("$5,400 for 2 nights, 50 overnight and 50 day guests for one day");
    expect(farmEstimateText(8, 1)).toBe("$1,620 for 2 nights, up to 10 overnight and 1 day guest for one day");
    expect(farmEstimateText(50, 51)).toBeNull();
    expect(farmEstimateText(10, -1)).toBeNull();
  });
});
