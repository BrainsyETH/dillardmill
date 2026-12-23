import { describe, expect, it } from "vitest";
import { buildBoard } from "./calendar-board";
import type { UnavailableRange } from "@/lib/db/availability";

const units = [
  { _id: "farm", name: "Book the Farm", isWholeProperty: true },
  { _id: "cottage", name: "Cozy Cottage" },
  { _id: "airstream", name: "Airstream" },
];
const range = (o: Partial<UnavailableRange>): UnavailableRange => ({
  unitId: "cottage",
  start: "2027-02-03",
  end: "2027-02-05",
  source: "airbnb",
  ref: "a1",
  ...o,
});
const FROM = "2027-02-01";

describe("buildBoard", () => {
  it("places a bar on the nights it takes and leaves the check-out day free", () => {
    const [, cottage, airstream] = buildBoard(units, [range({})], [], FROM, 7);
    expect(cottage.bars).toMatchObject([
      { kind: "airbnb", col: 2, span: 2, label: "Airbnb" },
    ]);
    expect(cottage.free).toEqual([true, true, false, false, true, true, true]);
    expect(airstream.bars).toEqual([]);
    expect(airstream.free.every(Boolean)).toBe(true);
  });

  it("shows a stay's booking in the Farm row, and the Farm's in every stay row", () => {
    const rows = buildBoard(
      units,
      [
        range({}),
        range({
          unitId: "farm",
          source: "block",
          ref: "b1",
          start: "2027-02-06",
          end: "2027-02-08",
          label: "Wedding",
        }),
      ],
      [],
      FROM,
      7,
    );
    const [farm, cottage, airstream] = rows;
    expect(farm.bars.map((b) => [b.kind, b.label, b.col, b.span])).toEqual([
      ["shared", "Cozy Cottage", 2, 2],
      ["block", "Wedding", 5, 2],
    ]);
    expect(farm.free).toEqual([true, true, false, false, true, false, false]);
    expect(cottage.bars.map((b) => b.kind)).toEqual(["airbnb", "shared"]);
    expect(airstream.bars).toMatchObject([
      { kind: "shared", label: "Book the Farm" },
    ]);
    expect(airstream.bars[0].detail).toBe(
      "Airstream can’t be booked while this is taken. Book the Farm: Blocked here · Wedding",
    );
    // Only the row that owns a block can remove it.
    expect(airstream.bars[0].blockId).toBeUndefined();
    expect(farm.bars[1].blockId).toBe("b1");
  });

  it("tells a waiting request from a confirmed booking and names the guest", () => {
    const [, cottage] = buildBoard(
      units,
      [
        range({ source: "direct", ref: "r1" }),
        range({
          source: "direct",
          ref: "c1",
          start: "2027-02-05",
          end: "2027-02-07",
        }),
        range({
          source: "direct",
          ref: "p1",
          start: "2027-02-07",
          end: "2027-02-08",
        }),
      ],
      [
        { id: "r1", guest_name: "Jordan Rivers", booking_status: "requested" },
        { id: "c1", guest_name: "Sam Lee", booking_status: "confirmed" },
      ],
      FROM,
      7,
    );
    expect(cottage.bars.map((b) => [b.kind, b.label, b.bookingId])).toEqual([
      ["request", "Request · Jordan Rivers", "r1"],
      ["confirmed", "Sam Lee", "c1"],
      ["hold", "Card check", "p1"],
    ]);
  });

  it("clips entries that start before or run past the window, and marks platform blocks", () => {
    const [, cottage] = buildBoard(
      units,
      [
        range({ start: "2027-01-28", end: "2027-02-02", kind: "block" }),
        range({
          ref: "a2",
          start: "2027-02-06",
          end: "2027-02-20",
          source: "hipcamp",
        }),
        range({ ref: "a3", start: "2027-03-01", end: "2027-03-03" }),
      ],
      [],
      FROM,
      7,
    );
    expect(
      cottage.bars.map((b) => [b.col, b.span, b.label, b.platformBlock]),
    ).toEqual([
      [0, 1, "Airbnb block", true],
      [5, 2, "Hipcamp", false],
    ]);
    // The real dates survive clipping for the detail line.
    expect(cottage.bars[0]).toMatchObject({
      start: "2027-01-28",
      end: "2027-02-02",
    });
  });

  it("merges overlapping stays into one bar in the Farm row", () => {
    const [farm] = buildBoard(
      units,
      [
        range({ start: "2027-02-02", end: "2027-02-04" }),
        range({
          unitId: "airstream",
          source: "direct",
          ref: "c1",
          start: "2027-02-03",
          end: "2027-02-06",
        }),
        range({
          unitId: "airstream",
          ref: "a9",
          start: "2027-02-06",
          end: "2027-02-07",
        }),
      ],
      [{ id: "c1", guest_name: "Sam Lee", booking_status: "confirmed" }],
      FROM,
      7,
    );
    expect(farm.bars.map((b) => [b.label, b.col, b.span, b.bookingId])).toEqual(
      [
        ["Cozy Cottage + Airstream", 1, 4, undefined],
        ["Airstream", 5, 1, undefined],
      ],
    );
    expect(farm.free).toEqual([true, false, false, false, false, false, true]);
  });

  it("stacks a request and a platform block on the same nights so both show", () => {
    const [, cottage] = buildBoard(
      units,
      [
        range({ source: "direct", ref: "r1" }),
        range({ ref: "blk", kind: "block" }),
        range({ ref: "later", start: "2027-02-06", end: "2027-02-07" }),
      ],
      [{ id: "r1", guest_name: "Jordan Rivers", booking_status: "requested" }],
      FROM,
      7,
    );
    expect(
      cottage.bars.map((b) => [b.label, b.lane, b.lanes, b.cluster]),
    ).toEqual([
      ["Request · Jordan Rivers", 0, 2, 0],
      ["Airbnb block", 1, 2, 0],
      ["Airbnb", 0, 1, 1],
    ]);
  });

  it("stacks a stay's own booking over the Farm being taken", () => {
    const [, cottage] = buildBoard(
      units,
      [
        range({ start: "2027-02-02", end: "2027-02-05" }),
        range({
          unitId: "farm",
          source: "block",
          ref: "b1",
          start: "2027-02-04",
          end: "2027-02-07",
        }),
      ],
      [],
      FROM,
      7,
    );
    expect(cottage.bars.map((b) => [b.kind, b.lane, b.lanes])).toEqual([
      ["airbnb", 0, 2],
      ["shared", 1, 2],
    ]);
    expect(new Set(cottage.bars.map((b) => b.cluster)).size).toBe(1);
  });
});
