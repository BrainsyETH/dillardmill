"use client";
import { useRef, useState } from "react";
import { todayAtProperty } from "@/lib/booking/dates";
import { FARM_EVENT_MAX, FARM_MAX_GUESTS, farmEstimateText } from "@/lib/booking/farm-rates";
import { track } from "@/lib/track";
import { HumanCheck } from "./HumanCheck";

export function GuestMessageForm({
  kind = "contact",
  unitSlug = "",
  initialCheckIn = "",
  initialCheckOut = "",
  initialGuests = "",
  initialPets = "",
  initialEvent = "",
  initialEventDate = "",
  initialDayGuests = "",
  units = [],
}: {
  kind?: "contact" | "inquiry";
  unitSlug?: string;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: string;
  initialPets?: string;
  initialEvent?: string;
  initialEventDate?: string;
  initialDayGuests?: string;
  units?: { slug: string; name: string; maxGuests?: number; maxPets?: number }[];
}) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [stay, setStay] = useState(unitSlug);
  const [guests, setGuests] = useState(initialGuests);
  const [dayGuests, setDayGuests] = useState(initialDayGuests);
  const selected = units.find((u) => u.slug === stay);
  const maxPets = selected?.maxPets ?? 5;
  const [pets, setPets] = useState(initialPets);
  const [error, setError] = useState("");
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const estimate = stay === "book-the-farm" ? farmEstimateText(Number(guests), Number(dayGuests)) : null;
  const submission = useRef("");
  const status = useRef<HTMLDivElement>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setState("sending");
    const data = new FormData(e.currentTarget);
    if (!submission.current) submission.current = crypto.randomUUID();
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: submission.current,
          kind,
          name: data.get("name"),
          email: data.get("email"),
          phone: data.get("phone") || undefined,
          unitSlug: data.get("unitSlug") || undefined,
          pets: data.get("pets") ? Number(data.get("pets")) : undefined,
          event: data.get("event") || undefined,
          eventDate: data.get("eventDate") || undefined,
          dayGuests: Number(data.get("dayGuests")) || undefined,
          checkIn: data.get("checkIn") || undefined,
          checkOut: data.get("checkOut") || undefined,
          guests: data.get("guests") ? Number(data.get("guests")) : undefined,
          message: data.get("message"),
          website: data.get("website"),
          turnstileToken: token,
        }),
      });
      const result = await res.json();
      if (!res.ok || !result.ok)
        throw new Error(
          result.error || "Your message could not be saved. Please try again.",
        );
      track(kind === "inquiry" ? "Inquiry sent" : "Message sent", { stay: stay || "none" });
      setState("sent");
      setTimeout(() => status.current?.focus(), 0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Your message could not be saved. Please call (314) 843-4321.",
      );
      setState("idle");
      setToken("");
      setAttempt((a) => a + 1);
    }
  }
  if (state === "sent")
    return (
      <div
        ref={status}
        tabIndex={-1}
        role="status"
        className="border-t border-brand-forest pt-6"
      >
        <h2 className="text-3xl mb-4">Your message is with us.</h2>
        <p>
          We’ll reply to the email address you provided.{" "}
          {kind === "inquiry" &&
            "This is an inquiry; your dates are not reserved yet."}
        </p>
        <p className="mt-4 text-sm">
          If you need to reach us sooner, call{" "}
          <a className="underline" href="tel:+13148434321">
            (314) 843-4321
          </a>
          .
        </p>
      </div>
    );
  return (
    <form
      onSubmit={submit}
      className="space-y-5"
      aria-label={kind === "inquiry" ? "Stay inquiry" : "Contact your hosts"}
    >
      {kind === "inquiry" && (
        <>
          <label className="field-label">
            Which stay?
            <select
              name="unitSlug"
              value={stay}
              onChange={(event) => setStay(event.target.value)}
              className="field"
            >
              <option value="">Help me choose</option>
              {units.length ? (
                units.map((u) => (
                  <option key={u.slug} value={u.slug}>
                    {u.name}
                  </option>
                ))
              ) : (
                <option value={unitSlug}>
                  {unitSlug === "book-the-farm"
                    ? "The whole Farm"
                    : "This stay"}
                </option>
              )}
            </select>
          </label>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="field-label">
              Check in <span className="font-normal">(optional)</span>
              <input
                type="date"
                name="checkIn"
                min={todayAtProperty()}
                defaultValue={initialCheckIn}
                className="field"
              />
            </label>
            <label className="field-label">
              Check out <span className="font-normal">(optional)</span>
              <input
                type="date"
                name="checkOut"
                min={todayAtProperty()}
                defaultValue={initialCheckOut}
                className="field"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="field-label">
              {stay === "book-the-farm" ? "Overnight guests" : "Guests"}
              <input
                type="number"
                name="guests"
                min={1}
                max={stay === "book-the-farm" ? FARM_MAX_GUESTS : (selected?.maxGuests ?? 100)}
                required
                value={guests}
                onChange={(event) => setGuests(event.target.value)}
                className="field"
              />
            </label>
            <label className="field-label">
              Pets
              <select name="pets" value={Number(pets) <= maxPets ? pets : ""} onChange={(event) => setPets(event.target.value)} className="field">
                <option value="">Optional</option>
                {Array.from({ length: maxPets + 1 }, (_, n) => (
                  <option key={n} value={n}>{n || "No pets"}</option>
                ))}
              </select>
            </label>
          </div>
          {estimate && <p role="status">{estimate}</p>}
          {stay === "book-the-farm" && (
            <div className="grid grid-cols-2 gap-4">
              <label className="field-label col-span-2">
                Occasion
                <select name="event" defaultValue={/^(wedding|other)$/.test(initialEvent) ? initialEvent : ""} className="field">
                  <option value="">Optional</option>
                  <option value="wedding">Wedding, barn included</option>
                  <option value="other">Other gathering</option>
                </select>
              </label>
              <label className="field-label">
                Day guests
                <input
                  type="number"
                  name="dayGuests"
                  min={0}
                  max={FARM_EVENT_MAX - (Number(guests) || 1)}
                  value={dayGuests}
                  onChange={(event) => setDayGuests(event.target.value)}
                  className="field"
                />
              </label>
              <label className="field-label">
                Event date <span className="font-normal">(optional)</span>
                <input
                  type="date"
                  name="eventDate"
                  min={todayAtProperty()}
                  defaultValue={initialEventDate}
                  className="field"
                />
              </label>
            </div>
          )}
        </>
      )}
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="field-label">
          Your name
          <input
            name="name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={120}
            className="field"
          />
        </label>
        <label className="field-label">
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            maxLength={200}
            className="field"
          />
        </label>
      </div>
      <label className="field-label">
        Phone <span className="font-normal">(optional)</span>
        <input
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={40}
          className="field"
        />
      </label>
      <label className="field-label">
        {stay === "book-the-farm"
          ? "Tell us about your gathering"
          : kind === "inquiry" ? "Tell us about your stay" : "Your message"}
        <textarea
          name="message"
          placeholder={stay === "book-the-farm"
            ? "What are you celebrating, and what do you have in mind for the day?"
            : undefined}
          rows={5}
          required
          minLength={5}
          maxLength={3900}
          className="field"
        />
      </label>
      <div className="absolute -left-[10000px]" aria-hidden="true">
        <label>
          Leave this empty
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <HumanCheck action="inquiry" onToken={setToken} attempt={attempt} />
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <p className="text-sm text-brand-stone">
        We use your details to respond to this message.{" "}
        {kind === "inquiry" &&
          "No card needed; sending this form does not reserve dates."}
      </p>
      <button
        className="btn btn-primary"
        type="submit"
        disabled={
          state === "sending" ||
          (!!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !token)
        }
      >
        {state === "sending"
          ? "Sending…"
          : kind === "inquiry"
            ? "Send your inquiry"
            : "Send message"}
      </button>
    </form>
  );
}
