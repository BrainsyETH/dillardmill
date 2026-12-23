"use client";

import { useState } from "react";
import { addDays, isIsoDate, todayAtProperty } from "@/lib/booking/dates";
import { FARM_EVENT_MAX, FARM_NIGHTS, farmEstimateText } from "@/lib/booking/farm-rates";

type Details = {
  stay?: string;
  farm?: boolean;
  barn?: boolean;
  checkIn?: string;
  checkOut?: string;
  guests?: string;
  pets?: string;
  event?: string;
  eventDate?: string;
  dayGuests?: string;
};

// Shown when the on-site request forms are not available: email and phone only.
export function ReservationOptions(details: Details) {
  const { stay, farm, pets } = details;
  const [checkIn, setCheckIn] = useState(
    isIsoDate(details.checkIn) ? details.checkIn : "",
  );
  const [checkOut, setCheckOut] = useState(
    isIsoDate(details.checkOut) ? details.checkOut : "",
  );
  const [guests, setGuests] = useState(
    details.guests && /^([1-9]|[1-4][0-9]|50)$/.test(details.guests) ? details.guests : "",
  );
  const [eventDate, setEventDate] = useState(
    isIsoDate(details.eventDate) ? details.eventDate : "",
  );
  const [dayGuests, setDayGuests] = useState(
    farm && /^[1-9]\d?$/.test(details.dayGuests ?? "") ? details.dayGuests! : "",
  );
  const wedding = details.event === "wedding";
  const nights = farm ? FARM_NIGHTS : 1;
  const [copied, setCopied] = useState("");
  const estimate = farm ? farmEstimateText(Number(guests), Number(dayGuests)) : null;
  const summary = [
    stay,
    isIsoDate(checkIn) && `Check-in: ${checkIn}`,
    isIsoDate(checkOut) && `Check-out: ${checkOut}`,
    farm && wedding && "Event: Wedding (barn included)",
    estimate && `Estimate: ${estimate}`,
    farm && eventDate && `Event date: ${eventDate}`,
    guests && `${farm ? "Overnight guests" : "Guests"}: ${guests}`,
    farm && Number(dayGuests) > 0 && `Day guests: ${dayGuests}`,
    pets && /^[0-5]$/.test(pets) && `Pets: ${pets}`,
  ].filter(Boolean).join("\n");
  const barn = farm && (details.barn || wedding || !!eventDate);
  const subject = farm && wedding ? "Wedding inquiry" : barn ? "Farm and barn inquiry" : stay || "Pine Valley stay";
  const question = barn
    ? "Could you confirm availability and pricing for our event?"
    : "Could you confirm availability and pricing?";
  const email = "mailto:pinevalley@dillardmill.com?subject=" +
    encodeURIComponent(subject) + "&body=" +
    encodeURIComponent([question, summary].filter(Boolean).join("\n\n"));

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied("Stay details copied.");
    } catch {
      setCopied("Select and copy the details above, or use the email link below.");
    }
  }

  const hasDetails = summary && summary !== stay;
  return (
    <div className="space-y-5">
      <h2 className="text-3xl">Request dates</h2>
      <div className="grid grid-cols-2 gap-4">
        <label className="field-label min-w-0">
          Check in
          <input
            type="date"
            min={todayAtProperty()}
            value={checkIn}
            onChange={(e) => {
              setCopied("");
              setCheckIn(e.target.value);
              if (e.target.value && checkOut && checkOut < addDays(e.target.value, nights)) setCheckOut("");
            }}
            className="field"
          />
        </label>
        <label className="field-label min-w-0">
          Check out
          <input
            type="date"
            min={addDays(checkIn || todayAtProperty(), nights)}
            value={checkOut}
            onChange={(e) => {
              setCopied("");
              setCheckOut(e.target.value);
            }}
            className="field"
          />
        </label>
        <label className="field-label min-w-0">
          {farm ? "Overnight guests" : "Guests"}
          <select
            value={guests}
            onChange={(e) => {
              setCopied("");
              setGuests(e.target.value);
            }}
            className="field"
          >
            <option value="">Still planning</option>
            {Array.from({ length: 50 }, (_, i) => (
              <option key={i + 1} value={i + 1}>{i + 1}</option>
            ))}
          </select>
        </label>
        {farm && (
          <label className="field-label min-w-0">
            Day guests
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={FARM_EVENT_MAX - (Number(guests) || 1)}
              value={dayGuests}
              onChange={(e) => {
                setCopied("");
                setDayGuests(e.target.value);
              }}
              className="field"
            />
          </label>
        )}
        {farm && (
          <label className="field-label min-w-0">
            Event date
            <input
              type="date"
              min={todayAtProperty()}
              value={eventDate}
              onChange={(e) => {
                setCopied("");
                setEventDate(e.target.value);
              }}
              className="field"
            />
          </label>
        )}
      </div>
      {hasDetails && (
        <div className="border-y border-brand-sand py-4 space-y-2">
          <p className="whitespace-pre-line select-text">{summary}</p>
          <button type="button" className="text-link min-h-11" onClick={copy}>
            Copy stay details
          </button>
          <p role="status" className="text-sm">{copied}</p>
        </div>
      )}
      <p className="text-sm leading-relaxed">
        Your hosts will confirm availability and pricing.
      </p>
      <a className="btn btn-primary w-full" href={email}>{farm && wedding ? "Email about your wedding" : barn ? "Email about the barn" : "Email your hosts"}</a>
      <div className="flex flex-wrap gap-x-5 gap-y-3">
        <a href="tel:+13148434321" className="text-link">(314) 843-4321</a>
      </div>
    </div>
  );
}
