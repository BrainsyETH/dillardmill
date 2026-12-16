"use client";

import { useState } from "react";
import { isIsoDate, todayAtProperty } from "@/lib/booking/dates";

type Details = {
  stay?: string;
  farm?: boolean;
  barn?: boolean;
  checkIn?: string;
  checkOut?: string;
  guests?: string;
  pets?: string;
  eventDate?: string;
};

const request = "https://www.dillardmill.com/booking-request#block-";

// The live form is on a separate origin and does not expose a prefill API.
export function ReservationOptions(details: Details) {
  const { stay, farm, checkIn, checkOut, pets } = details;
  const [guests, setGuests] = useState(
    details.guests && /^([1-9]|[1-4][0-9]|50)$/.test(details.guests) ? details.guests : "",
  );
  const [eventDate, setEventDate] = useState(
    isIsoDate(details.eventDate) ? details.eventDate : "",
  );
  const [copied, setCopied] = useState("");
  const summary = [
    stay,
    isIsoDate(checkIn) && `Check-in: ${checkIn}`,
    isIsoDate(checkOut) && `Check-out: ${checkOut}`,
    farm && eventDate && `Event date: ${eventDate}`,
    guests && `${farm ? "Overnight guests" : "Guests"}: ${guests}`,
    pets && /^[0-5]$/.test(pets) && `Pets: ${pets}`,
  ].filter(Boolean).join("\n");
  const barn = farm && (details.barn || !!eventDate);
  const subject = barn ? "Farm and barn inquiry" : stay || "Pine Valley stay";
  const question = barn
    ? "Could you confirm availability, barn capacity and pricing, including any day visitors?"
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
      <h2 className="text-3xl">{farm ? "Ask about the farm" : "Request a stay"}</h2>
      {farm && (
        <div className="space-y-4">
          <label className="field-label">
            Event date (optional)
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
          <label className="field-label">
            Overnight guests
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
          <p className="text-sm">Include any day visitors in your message so we can confirm barn capacity and fees.</p>
        </div>
      )}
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
        {!farm ? "Send your dates and group size by email. Your hosts will confirm availability and pricing." : hasDetails
          ? "Paste your details into the booking form on dillardmill.com, or email us with the details filled in."
          : "Send your dates and group size through our booking form on dillardmill.com. We’ll confirm availability and pricing."}
      </p>
      <a className="btn btn-primary w-full" href={email}>{barn ? "Email about the barn" : "Email your hosts"}</a>
      <div className="flex flex-wrap gap-x-5 gap-y-3">
        {farm && <a href={request} className="text-link">Open booking form ↗</a>}
        <a href="tel:+13148434321" className="text-link">(314) 843-4321</a>
      </div>
    </div>
  );
}
