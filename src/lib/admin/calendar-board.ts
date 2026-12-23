// Shapes the owner's calendar: one row per stay, one column per night, with a
// bar for everything that makes a night unavailable in that row.

import { addDays, nightsBetween } from "@/lib/booking/dates";
import type { UnavailableRange } from "@/lib/db/availability";

export type BarKind =
  | "confirmed" // website booking, approved
  | "request" // website request waiting on the owner
  | "hold" // website request whose card is still being authorized
  | "block" // blocked here by the owner
  | "airbnb"
  | "hipcamp"
  | "vrbo"
  | "shared"; // taken through another row that shares these nights

export interface BoardBar {
  key: string;
  kind: BarKind;
  /** Imported "Not available" entry rather than a real reservation. */
  platformBlock: boolean;
  /** First column and number of columns, clipped to the window. */
  col: number;
  span: number;
  /**
   * Entries that share nights in one row are stacked rather than drawn over
   * each other: `lane` of `lanes`, and every bar in the pile has the same
   * `cluster` so a tap can list them all.
   */
  lane: number;
  lanes: number;
  cluster: number;
  start: string;
  end: string;
  /** Short text drawn on the bar. */
  label: string;
  /** Full description for the detail line and screen readers. */
  detail: string;
  bookingId?: string;
  blockId?: string;
}

export interface BoardRow {
  id: string;
  name: string;
  bars: BoardBar[];
  /** Per column: true when nothing in this row or a related row takes the night. */
  free: boolean[];
}

export interface BoardUnit {
  _id: string;
  name: string;
  isWholeProperty?: boolean;
}

export interface BoardBooking {
  id: string;
  guest_name: string;
  booking_status: string;
}

const PLATFORM: Record<string, string> = {
  airbnb: "Airbnb",
  hipcamp: "Hipcamp",
  vrbo: "VRBO",
};

/** A whole-property stay and every other stay take each other's nights. */
function sharesNights(a: BoardUnit, b: BoardUnit) {
  return a._id !== b._id && Boolean(a.isWholeProperty || b.isWholeProperty);
}

function describe(
  r: UnavailableRange,
  booking: BoardBooking | undefined,
): Pick<BoardBar, "kind" | "label" | "detail" | "platformBlock"> {
  if (r.source === "direct") {
    const who = booking?.guest_name ?? "Website guest";
    if (booking?.booking_status === "confirmed")
      return {
        kind: "confirmed",
        platformBlock: false,
        label: who,
        detail: `Website booking, confirmed · ${who}`,
      };
    if (booking?.booking_status === "requested")
      return {
        kind: "request",
        platformBlock: false,
        label: `Request · ${who}`,
        detail: `Website request waiting for your answer · ${who}`,
      };
    return {
      kind: "hold",
      platformBlock: false,
      label: "Card check",
      detail: "Website request, card being authorized",
    };
  }
  if (r.source === "block")
    return {
      kind: "block",
      platformBlock: false,
      label: r.label || "Blocked",
      detail: `Blocked here${r.label ? ` · ${r.label}` : ""}`,
    };
  const platform = PLATFORM[r.source] ?? r.source;
  const isBlock = r.kind === "block";
  return {
    kind: r.source,
    platformBlock: isBlock,
    label: isBlock ? `${platform} block` : platform,
    detail: `${platform} ${isBlock ? "block (“Not available”)" : "reservation"}${r.label && !isBlock ? ` · ${r.label}` : ""}`,
  };
}

/**
 * @param ranges every unavailable range for every unit, in any order
 * @param from   first night shown
 * @param days   number of nights shown
 */
export function buildBoard(
  units: BoardUnit[],
  ranges: UnavailableRange[],
  bookings: BoardBooking[],
  from: string,
  days: number,
): BoardRow[] {
  const to = addDays(from, days);
  const byId = new Map(bookings.map((b) => [b.id, b]));
  const unitById = new Map(units.map((u) => [u._id, u]));
  // The same range can arrive once per unit it was fetched for.
  const unique = [
    ...new Map(
      ranges.map((r) => [`${r.unitId}|${r.source}|${r.ref}|${r.start}`, r]),
    ).values(),
  ];

  return units.map((unit) => {
    const free = Array<boolean>(days).fill(true);
    const bars: Omit<BoardBar, "lane" | "lanes" | "cluster">[] = [];
    // Nights taken through another row, merged where they overlap so the
    // Farm's row shows one bar for "two stays are booked", not a pile.
    const shared: {
      start: string;
      end: string;
      names: string[];
      details: string[];
      bookingId?: string;
    }[] = [];
    for (const r of [...unique].sort((a, b) => (a.start < b.start ? -1 : 1))) {
      const owner = unitById.get(r.unitId);
      if (!owner) continue;
      const own = r.unitId === unit._id;
      if (!own && !sharesNights(unit, owner)) continue;
      if (r.start >= to || r.end <= from) continue;
      const d = describe(
        r,
        r.source === "direct" ? byId.get(r.ref) : undefined,
      );
      const bookingId = r.source === "direct" ? r.ref : undefined;
      if (own) {
        bars.push({
          key: `${r.unitId}|${r.source}|${r.ref}|${r.start}`,
          ...clip(r.start, r.end),
          start: r.start,
          end: r.end,
          ...d,
          bookingId,
          blockId: r.source === "block" ? r.ref : undefined,
        });
        continue;
      }
      const last = shared[shared.length - 1];
      if (last && r.start < last.end) {
        if (r.end > last.end) last.end = r.end;
        if (!last.names.includes(owner.name)) last.names.push(owner.name);
        last.details.push(`${owner.name}: ${d.detail}`);
        last.bookingId = undefined;
      } else
        shared.push({
          start: r.start,
          end: r.end,
          names: [owner.name],
          details: [`${owner.name}: ${d.detail}`],
          bookingId,
        });
    }
    for (const g of shared)
      bars.push({
        key: `shared|${g.start}|${g.names.join("+")}`,
        ...clip(g.start, g.end),
        start: g.start,
        end: g.end,
        kind: "shared",
        platformBlock: false,
        label:
          g.names.length > 2 ? `${g.names.length} stays` : g.names.join(" + "),
        detail: `${unit.name} can’t be booked while ${g.names.length > 1 ? "these are" : "this is"} taken. ${g.details.join("; ")}`,
        bookingId: g.bookingId,
      });
    for (const b of bars)
      for (let i = b.col; i < b.col + b.span; i++) free[i] = false;
    return { id: unit._id, name: unit.name, bars: stack(bars), free };
  });

  /** Order by start and give overlapping bars their own lane. */
  function stack(placed: Omit<BoardBar, "lane" | "lanes" | "cluster">[]) {
    const sorted = [...placed].sort(
      (a, b) =>
        a.col - b.col ||
        Number(a.kind === "shared") - Number(b.kind === "shared") ||
        b.span - a.span,
    );
    const out: BoardBar[] = [];
    let cluster = -1;
    let clusterEnd = -1;
    let laneEnds: number[] = [];
    let members: BoardBar[] = [];
    const close = () => members.forEach((b) => (b.lanes = laneEnds.length));
    for (const bar of sorted) {
      if (bar.col >= clusterEnd) {
        close();
        cluster++;
        laneEnds = [];
        members = [];
      }
      let lane = laneEnds.findIndex((end) => end <= bar.col);
      if (lane < 0) lane = laneEnds.length;
      laneEnds[lane] = bar.col + bar.span;
      clusterEnd = Math.max(clusterEnd, bar.col + bar.span);
      const stacked: BoardBar = { ...bar, lane, lanes: 1, cluster };
      members.push(stacked);
      out.push(stacked);
    }
    close();
    return out;
  }

  function clip(rangeStart: string, rangeEnd: string) {
    const start = rangeStart < from ? from : rangeStart;
    const end = rangeEnd > to ? to : rangeEnd;
    return { col: nightsBetween(from, start), span: nightsBetween(start, end) };
  }
}
