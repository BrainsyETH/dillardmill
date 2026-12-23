"use client";

import { useEffect, useMemo, useState } from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import {
  bookedNights,
  canCheckOut,
  dayState,
  maxCheckOut,
} from "@/lib/booking/calendar";
import { addDays, todayAtProperty } from "@/lib/booking/dates";
import { MAX_NIGHTS } from "@/lib/booking/pricing";

/** Local Date ↔ ISO calendar date, without UTC shifting. */
export function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function fromIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}
const short = (iso: string) =>
  fromIso(iso).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

interface DatePickerProps {
  unitSlug: string;
  minStay: number;
  checkIn?: string;
  checkOut?: string;
  onChange: (checkIn: string | undefined, checkOut: string | undefined) => void;
  /** Bump to force a reload of availability (e.g. after a conflict). */
  refreshKey?: number;
}

export function DatePicker({
  unitSlug,
  minStay,
  checkIn,
  checkOut,
  onChange,
  refreshKey = 0,
}: DatePickerProps) {
  const today = todayAtProperty();
  const [retry, setRetry] = useState(0);
  const requestKey = `${unitSlug}|${today}|${refreshKey}|${retry}`;
  const [result, setResult] = useState<{
    key: string;
    ranges: { start: string; end: string }[];
    error: boolean;
  }>({
    key: "",
    ranges: [],
    error: false,
  });
  const loading = result.key !== requestKey;
  const ranges = result.ranges;
  const loadError = !loading && result.error;

  useEffect(() => {
    let cancelled = false;
    fetch(
      `/api/booking/booked-dates?unit=${encodeURIComponent(unitSlug)}&from=${today}&to=${addDays(today, 548)}`,
    )
      .then((r) =>
        r.ok ? r.json() : Promise.reject(new Error(String(r.status))),
      )
      .then(
        (data) =>
          !cancelled &&
          setResult({
            key: requestKey,
            ranges: data.ranges ?? [],
            error: false,
          }),
      )
      .catch(
        () =>
          !cancelled && setResult({ key: requestKey, ranges: [], error: true }),
      );
    return () => {
      cancelled = true;
    };
  }, [unitSlug, today, requestKey]);

  const booked = useMemo(() => bookedNights(ranges), [ranges]);
  const choosingCheckOut = Boolean(checkIn && !checkOut);

  // If availability changed under an existing selection, clear it.
  useEffect(() => {
    if (
      !loading &&
      checkIn &&
      checkOut &&
      !canCheckOut(checkOut, checkIn, booked, minStay)
    ) {
      onChange(undefined, undefined);
    }
  }, [loading, booked, checkIn, checkOut, minStay, onChange]);

  // A note about the last tap. It belongs to one selection, so it disappears
  // as soon as the dates change.
  const selectionKey = `${checkIn ?? ""}|${checkOut ?? ""}`;
  const [note, setNote] = useState({ key: "", text: "" });
  const notice = note.key === selectionKey ? note.text : "";

  const stateOf = (iso: string) =>
    dayState(iso, booked, minStay, today, choosingCheckOut ? checkIn : undefined);
  const inSelection = (iso: string) =>
    Boolean(checkIn && iso >= checkIn && iso <= (checkOut ?? checkIn));
  // Only days that can be neither end of a stay are switched off. Days that
  // need an explanation stay tappable so the tap can give one.
  const isDisabled = (date: Date) => {
    const iso = toIso(date);
    const state = stateOf(iso);
    return (state === "past" || state === "unavailable") && !inSelection(iso);
  };
  const isUnavailable = (date: Date) => {
    const iso = toIso(date);
    return stateOf(iso) === "unavailable" && !inSelection(iso);
  };
  const isTooShort = (date: Date) => stateOf(toIso(date)) === "too-short";

  const handleDayClick = (date: Date) => {
    const iso = toIso(date);
    const state = stateOf(iso);
    if (state === "checkout" && checkIn) {
      onChange(checkIn, iso);
    } else if (state === "too-short" && checkIn) {
      // Keep the check-in and say what the earliest check-out is.
      setNote({
        key: selectionKey,
        text: `${minStay}-night minimum. Earliest check-out is ${short(addDays(checkIn, minStay))}.`,
      });
    } else if (state === "open") {
      if (iso === checkIn && !checkOut) return;
      // A later day that is not a valid check-out lies past a booking (or
      // the longest stay), so it starts a new stay. Say so.
      if (choosingCheckOut && checkIn && iso > checkIn) {
        const limit = maxCheckOut(checkIn, booked);
        setNote({
          key: `${iso}|`,
          text: booked.has(limit)
            ? `Booked nights are in between. Check-in is now ${short(iso)}.`
            : `Stays are up to ${MAX_NIGHTS} nights. Check-in is now ${short(iso)}.`,
        });
      }
      onChange(iso, undefined);
    } else if (state === "checkout-only") {
      setNote({
        key: selectionKey,
        text: `${short(iso)} is check-out only. Choose an earlier check-in.`,
      });
    } else if (state === "unavailable" && !booked.has(iso)) {
      setNote({
        key: selectionKey,
        text: `A ${minStay}-night stay does not fit from ${short(iso)}.`,
      });
    }
  };

  const selected = checkIn
    ? { from: fromIso(checkIn), to: checkOut ? fromIso(checkOut) : undefined }
    : undefined;

  return (
    <div>
      {/* Two lines are reserved so a longer message never moves the calendar. */}
      <p
        className={`text-sm mb-2 min-h-10 ${notice ? "font-medium text-brand-charcoal" : "text-brand-charcoal/70"}`}
        aria-live="polite"
      >
        {loading
          ? "Loading availability…"
          : loadError
            ? "Availability could not be loaded. Please retry or contact us."
            : notice
              ? notice
              : checkIn && checkOut
                ? `Selected: ${fromIso(checkIn).toLocaleDateString("en-US", { month: "short", day: "numeric" })} to ${fromIso(checkOut).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.`
                : choosingCheckOut && checkIn
                  ? `Check-in ${short(checkIn)}. Now choose your check-out date${minStay > 1 ? ` (${minStay}-night minimum)` : ""}.`
                  : "Choose your check-in date."}
      </p>
      {loadError && (
        <button
          type="button"
          className="text-link mb-4"
          onClick={() => setRetry((n) => n + 1)}
        >
          Retry availability
        </button>
      )}
      <DayPicker
        mode="range"
        selected={selected}
        onDayClick={handleDayClick}
        // Selection is fully controlled through onDayClick.
        onSelect={() => {}}
        disabled={loading || loadError ? true : isDisabled}
        modifiers={
          loading || loadError
            ? undefined
            : { unavailable: isUnavailable, tooShort: isTooShort }
        }
        modifiersClassNames={{
          unavailable: "day-unavailable",
          tooShort: "day-too-short",
        }}
        numberOfMonths={1}
        startMonth={fromIso(today)}
        endMonth={fromIso(addDays(today, 548))}
        defaultMonth={checkIn ? fromIso(checkIn) : fromIso(today)}
        excludeDisabled={false}
        className="text-sm"
        styles={{
          root: {
            ["--rdp-accent-color" as string]: "#2f4a34",
            ["--rdp-accent-background-color" as string]: "#F4F1EB",
          },
        }}
      />
      <div className="mt-3 flex items-center justify-between text-sm">
        <span className="flex items-center gap-2 text-brand-charcoal/70">
          <span aria-hidden="true" className="line-through opacity-45">
            12
          </span>{" "}
          Booked or unavailable
        </span>
        {(checkIn || checkOut) && (
          <button
            type="button"
            onClick={() => onChange(undefined, undefined)}
            className="underline text-brand-charcoal/80"
          >
            Clear dates
          </button>
        )}
      </div>
    </div>
  );
}
