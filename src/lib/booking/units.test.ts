import { expect, it } from "vitest";
import type { UnitRecord } from "@/lib/stays/repository";
import { toBookable } from "./units";

it("never takes card requests for the whole property, even if its setting is on", () => {
  const unit = { directBookingEnabled: true, basePriceCents: 160000, seasons: [] } as unknown as UnitRecord;
  expect(toBookable({ ...unit, isWholeProperty: true }).directBookingEnabled).toBe(false);
  expect(toBookable({ ...unit, isWholeProperty: false }).directBookingEnabled).toBe(true);
});
