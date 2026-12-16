import { describe, expect, it } from "vitest";
import { farmEstimate } from "./farm";

describe("Friday–Sunday farm estimate", () => {
  it.each([[1,1600], [10,1600], [11,1700], [16,2200], [30,3600], [31,3640], [50,4400]])(
    "prices %i overnight guests at $%i", (guests, subtotal) => {
      expect(farmEstimate(guests, 0)?.subtotal).toBe(subtotal);
    });
  it("adds the published pet fee once per stay", () => {
    expect(farmEstimate(31, 2)?.subtotal).toBe(3690);
  });
  it("does not extrapolate unsupported groups", () => {
    for (const size of [-1, 0, 1.5, 51, NaN]) expect(farmEstimate(size, 0)).toBeNull();
  });
});
