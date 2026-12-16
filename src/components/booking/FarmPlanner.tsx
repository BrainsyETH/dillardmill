"use client";

import { useState } from "react";
import { addDays, isIsoDate, todayAtProperty } from "@/lib/booking/dates";
import { farmEstimate } from "@/lib/booking/farm";

const money = (value: number) => "$" + value.toLocaleString("en-US");

export function FarmPlanner({ initial, status }: {
  initial: Record<string, string>;
  status: "clear" | "unknown" | "taken" | null;
}) {
  const [arrival, setArrival] = useState(initial.checkIn || "");
  const [departure, setDeparture] = useState(initial.checkOut || "");
  const [guests, setGuests] = useState(initial.guests || "10");
  const [pets, setPets] = useState(initial.pets || "0");
  const checked = arrival === initial.checkIn && departure === initial.checkOut ? status : null;
  const standard = (!arrival && !departure) || (isIsoDate(arrival) &&
    new Date(arrival).getUTCDay() === 5 && departure === addDays(arrival, 2));
  const rate = standard && farmEstimate(Number(guests), Number(pets));
  const query = new URLSearchParams({ unit: "book-the-farm", guests, pets });
  if (arrival && departure) {
    query.set("checkIn", arrival);
    query.set("checkOut", departure);
  }
  return (
    <form action="/availability#dates" className="booking-panel p-5 sm:p-8" aria-label="Plan a farm stay">
      <h2 className="text-3xl mb-2">Your weekend</h2>
      <p className="text-sm mb-5">Friday noon to Sunday noon · Two nights</p>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="field-label">Check in
          <input type="date" className="field min-w-0" name="checkIn" min={todayAtProperty()}
            required value={arrival} onChange={(e) => {
              const value = e.target.value;
              setArrival(value);
              setDeparture(isIsoDate(value) ? addDays(value, 2) : "");
            }} />
        </label>
        <label className="field-label">Check out
          <input type="date" className="field min-w-0" name="checkOut" required
            min={isIsoDate(arrival) ? addDays(arrival, 2) : addDays(todayAtProperty(), 2)}
            value={departure} onChange={(e) => setDeparture(e.target.value)} />
        </label>
        <label className="field-label">Overnight guests
          <select className="field" name="guests" value={guests} onChange={(e) => setGuests(e.target.value)}>
            {Array.from({length: 50}, (_, i) => <option key={i}>{i + 1}</option>)}
          </select>
        </label>
        <label className="field-label">Pets
          <select className="field" name="pets" value={pets} onChange={(e) => setPets(e.target.value)}>
            {[0,1,2,3,4,5].map((n) => <option key={n} value={n}>{n || "None"}</option>)}
          </select>
        </label>
      </div>
      <div className="my-6 border-y border-brand-sand py-5 space-y-2 text-sm" aria-live="polite">
        {rate ? <>
          <p className="flex justify-between"><span>Farm · up to 10 guests</span><span>$1,600</span></p>
          {rate.additional > 0 && <p className="flex justify-between"><span>{rate.additional} additional × $100</span><span>{money(rate.additional * 100)}</span></p>}
          {rate.campers > 0 && <p className="flex justify-between"><span>{rate.campers} camping × $40</span><span>{money(rate.campers * 40)}</span></p>}
          {rate.petFee > 0 && <p className="flex justify-between"><span>Pets · per stay</span><span>$50</span></p>}
          <p className="flex justify-between text-xl font-semibold pt-2"><span>Estimated subtotal</span><span>{money(rate.subtotal)}</span></p>
          <p>Cleaning included. Taxes, barn rental and day visitors are separate. Your hosts confirm the final price.</p>
        </> : <p>We’ll quote custom dates individually. The weekend package runs Friday to Sunday.</p>}
      </div>
      {checked && <p role="status" className="mb-4 font-semibold">
        {checked === "taken" ? "The full farm is unavailable for these nights. Try other dates."
          : checked === "clear" ? "No conflicts found. Your hosts will confirm dates and pricing."
          : "Your hosts need to check these dates. Send an inquiry for availability and a quote."}
      </p>}
      {!checked && <button className="btn btn-primary w-full" type="submit">Check dates</button>}
      {checked !== "taken" && (checked || (!arrival && !departure)) && (
        <a className={checked ? "btn btn-primary w-full" : "text-link mt-4 inline-block"} href={"/inquire?" + query}>
          {checked ? "Ask about these dates" : "My dates are flexible"} ↗
        </a>
      )}
    </form>
  );
}
