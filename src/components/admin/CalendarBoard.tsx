"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addDays, formatDay, formatStay } from "@/lib/booking/dates";
import type { BarKind, BoardBar, BoardRow } from "@/lib/admin/calendar-board";
import { call } from "./CalendarTools";

const DAY_PX = 36;
const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];

const BAR: Record<BarKind, string> = {
  confirmed: "bg-brand-forest text-white",
  request: "bg-brand-copper text-white",
  hold: "bg-brand-sand text-brand-charcoal",
  block: "bg-brand-stone text-white",
  airbnb: "bg-[#b4435a] text-white",
  hipcamp: "bg-brand-sky text-white",
  vrbo: "bg-[#4b4e9e] text-white",
  shared: "board-shared text-brand-charcoal",
};

const LEGEND: [BarKind, string, boolean?][] = [
  ["confirmed", "Website booking"],
  ["request", "Request waiting on you"],
  ["block", "Blocked here"],
  ["airbnb", "Airbnb"],
  ["hipcamp", "Hipcamp"],
  ["vrbo", "VRBO"],
  ["airbnb", "Platform “Not available”", true],
  ["shared", "Taken through another row"],
];

interface Selection {
  unitId: string;
  start: string;
  end: string; // exclusive
}

export function CalendarBoard({
  rows,
  from,
  days,
}: {
  rows: BoardRow[];
  from: string;
  days: number;
}) {
  const router = useRouter();
  const scroller = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<Selection | null>(null);
  const [note, setNote] = useState("");
  // The pile of entries that was tapped: every bar sharing those nights.
  const [open, setOpen] = useState<{ rowId: string; cluster: number } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  // On a phone the form opens below the grid; bring it into view without
  // moving the row that was just tapped more than needed.
  const showing = sel
    ? `block:${sel.unitId}`
    : open
      ? `${open.rowId}:${open.cluster}`
      : null;
  useEffect(() => {
    if (showing)
      panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [showing]);

  const cols = useMemo(
    () =>
      Array.from({ length: days }, (_, i) => {
        const iso = addDays(from, i);
        const [y, m, d] = iso.split("-").map(Number);
        const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
        return {
          iso,
          d,
          m,
          y,
          weekday,
          weekend: weekday === 5 || weekday === 6,
        };
      }),
    [from, days],
  );
  const months = useMemo(() => {
    const out: { key: string; label: string; col: number; span: number }[] = [];
    cols.forEach((c, i) => {
      const key = `${c.y}-${c.m}`;
      const last = out[out.length - 1];
      if (last?.key === key) last.span++;
      else
        out.push({
          key,
          col: i,
          span: 1,
          label: new Date(Date.UTC(c.y, c.m - 1, 1)).toLocaleDateString(
            "en-US",
            { month: "long", year: "numeric", timeZone: "UTC" },
          ),
        });
    });
    return out;
  }, [cols]);

  const rowById = (id: string) => rows.find((r) => r.id === id);
  const openRow = open ? rowById(open.rowId) : undefined;
  const openBars: BoardBar[] =
    open && openRow
      ? openRow.bars.filter((b) => b.cluster === open.cluster)
      : [];
  const nameOf = (id: string) => rowById(id)?.name ?? "this stay";

  function tapDay(row: BoardRow, i: number) {
    const iso = cols[i].iso;
    setOpen(null);
    setError(null);
    setDone(null);
    if (sel && sel.unitId === row.id && iso >= sel.start) {
      const first = cols.findIndex((c) => c.iso === sel.start);
      const clear = first >= 0 && row.free.slice(first, i + 1).every(Boolean);
      // Tapping the only selected night again clears it.
      if (iso === sel.start && sel.end === addDays(sel.start, 1))
        return setSel(null);
      if (clear) return setSel({ ...sel, end: addDays(iso, 1) });
    }
    setSel({ unitId: row.id, start: iso, end: addDays(iso, 1) });
  }

  async function block(e: React.FormEvent) {
    e.preventDefault();
    if (!sel) return;
    if (sel.end <= sel.start)
      return setError(
        "“Available again” must be after the first blocked night.",
      );
    setBusy(true);
    setError(null);
    try {
      await call("/api/admin/blocks", "POST", {
        unitId: sel.unitId,
        start: sel.start,
        end: sel.end,
        note: note.trim() || undefined,
      });
      setDone(
        `Blocked ${nameOf(sel.unitId)}, ${formatStay(sel.start, sel.end)}.`,
      );
      setSel(null);
      setNote("");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not block the dates.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function removeBlock(id: string) {
    setBusy(true);
    setError(null);
    try {
      await call("/api/admin/blocks", "DELETE", { id });
      setOpen(null);
      setDone("Block removed. Those dates are open again.");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not remove the block.",
      );
    } finally {
      setBusy(false);
    }
  }

  const selCols = sel
    ? {
        first: cols.findIndex((c) => c.iso === sel.start),
        last: cols.findIndex((c) => c.iso === addDays(sel.end, -1)),
      }
    : null;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2 text-sm">
        <span className="text-brand-stone mr-2">Jump to</span>
        <button
          type="button"
          className="min-h-11 px-3 text-link font-semibold"
          onClick={() =>
            scroller.current?.scrollTo({ left: 0, behavior: "smooth" })
          }
        >
          Today
        </button>
        {months.map((m) => (
          <button
            key={m.key}
            type="button"
            className="min-h-11 px-3 text-link"
            onClick={() =>
              scroller.current?.scrollTo({
                left: m.col * DAY_PX,
                behavior: "smooth",
              })
            }
          >
            {m.label.replace(/ \d{4}$/, "")}
          </button>
        ))}
      </div>

      <div
        ref={scroller}
        tabIndex={0}
        role="group"
        aria-label={`Availability by stay, ${formatDay(from)} onward. Scroll sideways for later dates.`}
        className="board relative mt-2 overflow-x-auto border border-brand-sand bg-white"
      >
        <div
          className="board-grid"
          style={{
            gridTemplateColumns: `var(--board-name) repeat(${days}, ${DAY_PX}px)`,
          }}
        >
          <div className="board-corner" style={{ gridRow: "1 / span 2" }} />
          {months.map((m) => (
            <div
              key={m.key}
              className="board-month"
              style={{
                gridRow: 1,
                gridColumn: `${m.col + 2} / span ${m.span}`,
              }}
            >
              <span>{m.span >= 3 ? m.label : ""}</span>
            </div>
          ))}
          {cols.map((c, i) => (
            <div
              key={c.iso}
              className={`board-day ${c.weekend ? "board-weekend" : ""} ${i === 0 ? "board-today" : ""}`}
              style={{ gridRow: 2, gridColumn: i + 2 }}
            >
              <span aria-hidden="true" className="block text-[0.65rem]">
                {WEEKDAY[c.weekday]}
              </span>
              <span aria-hidden="true">{c.d}</span>
              <span className="sr-only">{formatDay(c.iso)}</span>
            </div>
          ))}

          {rows.map((row, r) => (
            <div key={row.id} className="contents">
              <div className="board-name" style={{ gridRow: r + 3 }}>
                {row.name}
              </div>
              {cols.map((c, i) => {
                const picked =
                  sel?.unitId === row.id &&
                  selCols !== null &&
                  i >= selCols.first &&
                  i <= selCols.last;
                const cls = `board-cell ${c.weekend ? "board-weekend" : ""} ${i === 0 ? "board-today-col" : ""} ${picked ? "board-picked" : ""}`;
                const style = { gridRow: r + 3, gridColumn: i + 2 };
                return row.free[i] ? (
                  <button
                    key={c.iso}
                    type="button"
                    className={cls}
                    style={style}
                    aria-pressed={picked}
                    aria-label={`${row.name}, ${formatDay(c.iso)}: free. Block this night.`}
                    onClick={() => tapDay(row, i)}
                  />
                ) : (
                  <div key={c.iso} className={cls} style={style} />
                );
              })}
              {row.bars.map((bar) => {
                const isOpen =
                  open?.rowId === row.id && open.cluster === bar.cluster;
                return (
                  <button
                    key={bar.key}
                    type="button"
                    className={`board-bar ${BAR[bar.kind]} ${bar.platformBlock ? "board-striped" : ""} ${bar.lanes > 1 ? "board-bar-stacked" : ""} ${bar.lanes > 2 ? "board-bar-thin" : ""} ${isOpen ? "board-bar-open" : ""}`}
                    style={
                      {
                        gridRow: r + 3,
                        gridColumn: `${bar.col + 2} / span ${bar.span}`,
                        "--lane": bar.lane,
                        "--lanes": bar.lanes,
                      } as React.CSSProperties
                    }
                    aria-label={`${row.name}, ${formatStay(bar.start, bar.end)}: ${bar.detail}${bar.lanes > 1 ? ". Overlaps another entry on these nights; open to see all." : ""}`}
                    aria-expanded={isOpen}
                    onClick={() => {
                      setSel(null);
                      setDone(null);
                      setError(null);
                      setOpen(
                        isOpen ? null : { rowId: row.id, cluster: bar.cluster },
                      );
                    }}
                  >
                    <span>{bar.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div ref={panel} className="mt-4 min-h-24" aria-live="polite">
        {done && (
          <p className="mb-3 text-sm text-green-900" role="status">
            {done}
          </p>
        )}
        {error && (
          <p className="mb-3 text-sm text-red-800" role="alert">
            {error}
          </p>
        )}

        {openRow && openBars.length > 0 ? (
          <div className="border border-brand-sand bg-white p-4 text-sm">
            {openBars.length > 1 && (
              <p className="mb-3 font-semibold">
                {openBars.length} entries share nights on {openRow.name}. Check
                they are the same booking.
              </p>
            )}
            <ul className="divide-y divide-brand-sand">
              {openBars.map((bar) => (
                <li key={bar.key} className="py-3 first:pt-0">
                  <p className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className={`mt-1 inline-block h-3 w-6 shrink-0 rounded-sm ${BAR[bar.kind]} ${bar.platformBlock ? "board-striped" : ""}`}
                    />
                    <span>
                      <strong>{openRow.name}</strong> ·{" "}
                      {formatStay(bar.start, bar.end)}
                      <span className="mt-1 block text-brand-stone">
                        {bar.detail}
                      </span>
                    </span>
                  </p>
                  {(bar.bookingId || bar.blockId) && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
                      {bar.bookingId && (
                        <Link
                          className="btn btn-outline"
                          href={`/admin/bookings?view=upcoming&focus=${encodeURIComponent(bar.bookingId)}`}
                        >
                          Open booking
                        </Link>
                      )}
                      {bar.blockId && (
                        <button
                          type="button"
                          disabled={busy}
                          className="btn btn-outline"
                          onClick={() => removeBlock(bar.blockId!)}
                        >
                          {busy ? "Removing…" : "Remove block"}
                        </button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="text-link min-h-11"
              onClick={() => setOpen(null)}
            >
              Close
            </button>
          </div>
        ) : sel ? (
          <form
            onSubmit={block}
            className="border border-brand-sand bg-white p-4"
          >
            <p className="text-sm">
              <strong>Block {nameOf(sel.unitId)}</strong>
              {sel.end > sel.start && <> · {formatStay(sel.start, sel.end)}</>}
            </p>
            <p className="mt-1 text-sm text-brand-stone">
              Tap a later day in the same row to make it longer.
            </p>
            <div className="mt-3 grid gap-4 sm:grid-cols-4 items-end">
              <label className="block">
                <span className="field-label">First blocked night</span>
                <input
                  type="date"
                  required
                  className="field"
                  value={sel.start}
                  onChange={(e) =>
                    e.target.value && setSel({ ...sel, start: e.target.value })
                  }
                />
              </label>
              <label className="block">
                <span className="field-label">Available again</span>
                <input
                  type="date"
                  required
                  className="field"
                  value={sel.end}
                  min={addDays(sel.start, 1)}
                  onChange={(e) =>
                    e.target.value && setSel({ ...sel, end: e.target.value })
                  }
                />
              </label>
              <label className="block">
                <span className="field-label">Note (private)</span>
                <input
                  className="field"
                  maxLength={200}
                  placeholder="e.g. Airbnb guest"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <button disabled={busy} className="btn btn-primary">
                  {busy ? "Blocking…" : "Block dates"}
                </button>
                <button
                  type="button"
                  className="text-link min-h-11"
                  onClick={() => setSel(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </form>
        ) : (
          <p className="text-sm text-brand-stone max-w-2xl">
            Tap a free day to block it. Tap a bar to see what it is. Each column
            is one night; a guest who checks out on a day leaves that night
            free.
          </p>
        )}
      </div>
      <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-brand-stone">
        {LEGEND.map(([kind, label, striped]) => (
          <li key={label} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`inline-block h-3 w-6 rounded-sm ${BAR[kind]} ${striped ? "board-striped" : ""}`}
            />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
