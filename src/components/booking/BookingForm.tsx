"use client";

import { track } from "@/lib/track";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { HumanCheck } from "@/components/forms/HumanCheck";
import { DatePicker } from "./DatePicker";
import { GuestSelector } from "./GuestSelector";
import { SquarePayment, type CardHandle } from "./SquarePayment";
import type { Quote } from "@/lib/booking/pricing";
import type { GuestPolicies } from "@/lib/booking/service";
import { isIsoDate, todayAtProperty } from "@/lib/booking/dates";

interface BookingFormProps {
  unit: {
    _id: string;
    name: string;
    slug: { current: string };
    basePrice: number;
    cleaningFee?: number;
    baseGuests?: number;
    extraGuestFee?: number;
    petsAllowed?: boolean;
    maxPets?: number;
    petFee?: number;
    minStay?: number;
    maxGuests: number;
    directBookingEnabled?: boolean;
  };
  /** Pre-fill dates (ISO yyyy-mm-dd), e.g. from /lodging search. */
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: number;
  initialPets?: number;
  responseHours?: number;
}

const money = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

const pretty = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
};

type Step = "dates" | "details" | "payment";

// Each step has its own address, so the browser's Back and Forward buttons
// move between steps and a reload returns to the same one.
const STEP_HASH: Record<Step, string> = {
  dates: "#stay-request",
  details: "#stay-details",
  payment: "#stay-review",
};
// Any other fragment (a skip link, say) is not about the request: null.
const stepFromHash = (hash: string): Step | null =>
  hash === STEP_HASH.details
    ? "details"
    : hash === STEP_HASH.payment
      ? "payment"
      : hash === "" || hash === STEP_HASH.dates
        ? "dates"
        : null;

// What the guest has entered so far, kept for this browser tab only so a
// reload or a trip to another page does not wipe it. Card details are never
// stored: they stay inside Square's own form.
interface Draft {
  from: string;
  checkIn?: string;
  checkOut?: string;
  guests: number;
  pets: number;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  message: string;
  accepted: boolean;
}
function readDraft(key: string): Partial<Draft> {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(key) || "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}
const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.slice(0, max) : "";

export function BookingForm({
  unit,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  initialPets = 0,
  responseHours = 24,
}: BookingFormProps) {
  const router = useRouter();
  const slug = unit.slug.current;
  const minStay = Math.max(1, unit.minStay ?? 1);
  const maxPets = unit.petsAllowed ? (unit.maxPets ?? 2) : 0;

  const [step, setStep] = useState<Step>("dates");
  const [checkIn, setCheckIn] = useState<string | undefined>(
    isIsoDate(initialCheckIn) ? initialCheckIn : undefined,
  );
  const [checkOut, setCheckOut] = useState<string | undefined>(
    isIsoDate(initialCheckIn) && isIsoDate(initialCheckOut)
      ? initialCheckOut
      : undefined,
  );
  const [guests, setGuests] = useState(() =>
    Math.max(1, initialGuests ?? Math.min(2, unit.maxGuests || 1)),
  );
  const [pets, setPets] = useState(initialPets);
  const [humanToken, setHumanToken] = useState("");
  const [humanAttempt, setHumanAttempt] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  // A new step starts at the top of the screen. Focusing the heading alone
  // lets the browser stop wherever it first becomes visible, which on a phone
  // left the step's fields below the fold.
  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    heading.current?.focus({ preventScroll: true });
    if (panel.current) {
      window.scrollTo({
        top: panel.current.getBoundingClientRect().top + window.scrollY - 12,
        behavior: "instant",
      });
    }
  }, [step]);
  // Set when Continue or Send is pressed too early, so the reason can be shown.
  const [tried, setTried] = useState<Step | null>(null);
  const fieldId = useId();

  const goToStep = useCallback((next: Step, how: "push" | "replace") => {
    if (stepFromHash(window.location.hash) !== next) {
      if (how === "push") window.history.pushState(null, "", STEP_HASH[next]);
      else
        window.history.replaceState(window.history.state, "", STEP_HASH[next]);
    }
    // Returning to a later step opens it at the top, like arriving on it.
    // The first entry keeps the browser's own scroll memory for the page.
    window.history.scrollRestoration = next === "dates" ? "auto" : "manual";
    setStep(next);
  }, []);
  // The in-form Back button retraces the history entry Continue added, so the
  // browser's own Back button and this one always agree.
  const goBack = (previous: Step) => {
    if (step !== "dates" && stepFromHash(window.location.hash) === step)
      window.history.back();
    else setStep(previous);
  };
  useEffect(() => {
    const sync = () => {
      const target = stepFromHash(window.location.hash);
      if (target) setStep(target);
    };
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);
  const [calendarKey, setCalendarKey] = useState(0);

  const [quote, setQuote] = useState<Quote | null>(null);
  const [policies, setPolicies] = useState<GuestPolicies | null>(null);
  const [quoteState, setQuoteState] = useState<
    "idle" | "loading" | "ok" | "unavailable" | "error"
  >("idle");
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [message, setMessage] = useState("");
  const [accepted, setAccepted] = useState(false);

  const cardRef = useRef<CardHandle>(null);
  const [cardReady, setCardReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One idempotency key per attempt so a double-click can't authorize twice.
  const attemptKey = useRef<string>("");

  const draftKey = `pv-booking-draft:${slug}`;
  const [restored, setRestored] = useState(false);
  const linkedDates = isIsoDate(initialCheckIn);
  const maxGuests = unit.maxGuests || 1;
  // Runs once in the browser: the server cannot see this tab's saved draft.
  useEffect(() => {
    const draft = readDraft(draftKey);
    // A draft saved on this exact address is a reload or a return visit, so it
    // wins. Arriving from a new search keeps that search's dates and group.
    if (draft.from === window.location.search || !linkedDates) {
      const savedCheckIn =
        isIsoDate(draft.checkIn) && draft.checkIn >= todayAtProperty()
          ? draft.checkIn
          : undefined;
      if (savedCheckIn || draft.from !== undefined) {
        setCheckIn(savedCheckIn);
        setCheckOut(
          savedCheckIn &&
            isIsoDate(draft.checkOut) &&
            draft.checkOut > savedCheckIn
            ? draft.checkOut
            : undefined,
        );
      }
      const savedGuests = Number(draft.guests);
      if (
        Number.isInteger(savedGuests) &&
        savedGuests >= 1 &&
        savedGuests <= maxGuests
      )
        setGuests(savedGuests);
      const savedPets = Number(draft.pets);
      if (Number.isInteger(savedPets) && savedPets >= 0 && savedPets <= maxPets)
        setPets(savedPets);
    }
    setGuestName(text(draft.guestName, 200));
    setGuestEmail(text(draft.guestEmail, 320));
    setGuestPhone(text(draft.guestPhone, 40));
    setMessage(text(draft.message, 2000));
    // Agreeing covered the stay it was ticked for; a different search is a
    // new request and asks again.
    setAccepted(
      draft.accepted === true &&
        (draft.from === window.location.search || !linkedDates),
    );
    const start = stepFromHash(window.location.hash) ?? "dates";
    if (start !== "dates") window.history.scrollRestoration = "manual";
    setStep(start);
    setRestored(true);
  }, [draftKey, linkedDates, maxGuests, maxPets]);
  useEffect(() => {
    if (!restored) return;
    const draft: Draft = {
      from: window.location.search,
      checkIn,
      checkOut,
      guests,
      pets,
      guestName,
      guestEmail,
      guestPhone,
      message,
      accepted,
    };
    try {
      window.sessionStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      // Private browsing or a full store: the form still works without it.
    }
  }, [
    restored,
    draftKey,
    checkIn,
    checkOut,
    guests,
    pets,
    guestName,
    guestEmail,
    guestPhone,
    message,
    accepted,
  ]);
  // The price on screen is for exactly what is selected now. While a new
  // price loads, the old one stays in `quote` but must not be shown as the
  // total or sent: Back, a change, then Forward can arrive mid-load.
  const quoteCurrent =
    quoteState === "ok" &&
    !!quote &&
    quote.checkIn === checkIn &&
    quote.checkOut === checkOut &&
    quote.guests === guests &&
    quote.pets === pets &&
    guests <= maxGuests;
  const currentQuote = quoteCurrent ? quote : null;

  const detailErrors = {
    name: guestName.trim().length >= 2 ? "" : "Enter your full name.",
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim())
      ? ""
      : "Enter an email address, like name@example.com.",
    phone:
      guestPhone.replace(/\D/g, "").length >= 7
        ? ""
        : "Enter a phone number, including the area code.",
    accept: accepted
      ? ""
      : "Tick this box to agree to the cancellation policy and house rules.",
  };
  const firstDetailError = (
    Object.keys(detailErrors) as (keyof typeof detailErrors)[]
  ).find((key) => detailErrors[key]);

  // A later step with no dates or no price has nothing to show: a shared link,
  // a finished request, or dates that were taken meanwhile. Start at the dates.
  const stranded =
    restored &&
    step !== "dates" &&
    (!checkIn ||
      !checkOut ||
      guests > maxGuests ||
      quoteState === "error" ||
      quoteState === "unavailable");
  useEffect(() => {
    if (stranded) goToStep("dates", "replace");
  }, [stranded, step, goToStep]);
  // The review step is only for a request that could be sent. The browser's
  // Forward button can land here after a field was cleared or the agreement
  // unticked, so send the guest back to the details with the reason showing.
  const detailsMissing =
    restored && step === "payment" && !stranded && !!firstDetailError;
  const showDetailErrors = useCallback(() => {
    setTried("details");
    goToStep("details", "replace");
  }, [goToStep]);
  useEffect(() => {
    if (detailsMissing) showDetailErrors();
  }, [detailsMissing, showDetailErrors]);

  const onDatesChange = useCallback(
    (ci: string | undefined, co: string | undefined) => {
      setCheckIn(ci);
      setCheckOut(co);
      setTried(null);
    },
    [],
  );

  // Live server quote.
  useEffect(() => {
    if (!checkIn || !checkOut) {
      setQuote(null);
      setQuoteState("idle");
      return;
    }
    const controller = new AbortController();
    setQuoteState("loading");
    setQuoteError(null);
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/booking/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            unitSlug: slug,
            checkIn,
            checkOut,
            guests,
            pets,
          }),
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) {
          setQuote(null);
          setQuoteState("error");
          setQuoteError(data.error ?? "Could not price these dates.");
          return;
        }
        setQuote(data.quote);
        setPolicies(data.policies);
        setQuoteState(data.available ? "ok" : "unavailable");
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          setQuoteState("error");
          setQuoteError("Could not price these dates right now.");
        }
      }
    }, 250);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [slug, checkIn, checkOut, guests, pets]);

  if (unit.directBookingEnabled === false) {
    return (
      <div className="booking-panel p-6 space-y-3">
        <h3 className="font-serif text-2xl font-semibold text-brand-forest">
          Plan your stay
        </h3>
        <p className="text-brand-charcoal/80">
          {unit.name} is booked by request. Tell us your dates and group size
          and we&apos;ll put together a quote.
        </p>
        <a
          href={`/inquire?unit=${encodeURIComponent(slug)}`}
          className="btn btn-primary w-full text-center"
        >
          Send an inquiry
        </a>
      </div>
    );
  }

  const shown = (key: keyof typeof detailErrors) =>
    tried === "details" ? detailErrors[key] : "";

  const datesHint =
    tried !== "dates" || (checkIn && checkOut)
      ? ""
      : checkIn
        ? "Choose your check-out date on the calendar first."
        : "Choose your check-in and check-out dates on the calendar first.";
  const needsHumanCheck =
    !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !humanToken;
  const sendHint =
    tried !== "payment" || submitting
      ? ""
      : !cardReady
        ? "The card form is not ready yet. Wait for it to appear, then send your request."
        : needsHumanCheck
          ? "The security check has not finished yet. You can send your request once it does."
          : "";

  async function submit() {
    const quote = currentQuote;
    if (!quote || firstDetailError || !cardRef.current) return;
    setSubmitting(true);
    setError(null);
    try {
      if (!attemptKey.current) attemptKey.current = crypto.randomUUID();
      const [givenName, ...rest] = guestName.trim().split(/\s+/);
      const card = await cardRef.current.tokenize({
        amountCents: quote.totalCents,
        givenName,
        familyName: rest.join(" "),
        email: guestEmail.trim(),
        phone: guestPhone.trim(),
      });
      const res = await fetch("/api/booking/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          turnstileToken: humanToken,
          unitSlug: slug,
          checkIn: quote.checkIn,
          checkOut: quote.checkOut,
          guests: quote.guests,
          pets: quote.pets,
          guestName: guestName.trim(),
          guestEmail: guestEmail.trim(),
          guestPhone: guestPhone.trim(),
          specialRequests: message.trim() || null,
          acceptedPolicies: accepted,
          sourceId: card.sourceId,
          verificationToken: card.verificationToken,
          idempotencyKey: attemptKey.current,
          expectedTotalCents: quote.totalCents,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        try {
          window.sessionStorage.removeItem(draftKey);
        } catch {
          // Nothing saved, nothing to clear.
        }
        track("Request sent", { stay: unit.slug.current });
        router.push(
          `/booking/confirmation/${encodeURIComponent(data.confirmationCode)}`,
        );
        return;
      }
      // Each failed attempt gets a fresh key (a new card token is required anyway).
      attemptKey.current = "";
      if (data.code === "price_changed" && data.quote) {
        setQuote(data.quote);
        setError(`${data.error} New total: ${money(data.quote.totalCents)}.`);
      } else if (data.code === "dates_taken") {
        setError(data.error);
        setCheckIn(undefined);
        setCheckOut(undefined);
        setCalendarKey((k) => k + 1);
        goToStep("dates", "replace");
      } else {
        setError(
          data.error ?? "Something went wrong. Your card was not charged.",
        );
      }
    } catch (e) {
      attemptKey.current = "";
      setError(
        e instanceof Error
          ? e.message
          : "Something went wrong. Your card was not charged.",
      );
    } finally {
      setHumanToken("");
      setHumanAttempt((n) => n + 1);
      setSubmitting(false);
    }
  }

  const steps: { id: Step; label: string }[] = [
    { id: "dates", label: "Dates" },
    { id: "details", label: "Details" },
    { id: "payment", label: "Request" },
  ];
  const stepIndex = steps.findIndex((s) => s.id === step);

  return (
    <div ref={panel} className="booking-panel overflow-hidden">
      {/* Later steps carry a one-line stay summary instead, so the fields
          start near the top of a phone screen. */}
      {step === "dates" && (
        <div className="border-b border-brand-sand p-5 sm:p-6">
          <div className="font-serif text-2xl font-semibold">
            {unit.basePrice > 0 ? (
              <>
                From {money(Math.round(unit.basePrice * 100))}{" "}
                <span className="text-base font-normal">/ night</span>
              </>
            ) : (
              "Book your stay"
            )}
          </div>
          <div className="text-brand-stone text-sm mt-2">
            {unit.name}
            {minStay > 1 ? ` · ${minStay}-night minimum` : ""} · Sleeps{" "}
            {unit.maxGuests}
          </div>
        </div>
      )}

      <div className="p-5 sm:p-6 space-y-5">
        <h2 ref={heading} tabIndex={-1} className="text-2xl scroll-mt-28">
          {step === "dates"
            ? "Request your stay"
            : step === "details"
              ? "Your details"
              : "Review and send"}
        </h2>
        {step === "dates" && (
          <p className="text-sm leading-relaxed">
            We’ll reply within {policies?.requestResponseHours ?? responseHours}{" "}
            hours. Sending a request places a card hold; you’re charged only
            after we confirm.
          </p>
        )}
        <ol
          className="grid grid-cols-3 gap-2 border-b border-brand-sand pb-4 text-xs"
          aria-label="Booking steps"
        >
          {steps.map((s, i) => (
            <li
              key={s.id}
              aria-current={i === stepIndex ? "step" : undefined}
              className={
                i === stepIndex
                  ? "text-brand-forest font-semibold"
                  : "text-brand-stone"
              }
            >
              <span className="mr-1.5">
                {i < stepIndex ? "✓" : `${i + 1}.`}
              </span>
              {s.label}
            </li>
          ))}
        </ol>

        {error && (
          <div
            role="alert"
            className="p-4 bg-red-50 border border-red-200 rounded-sm text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {step === "dates" && (
          <div className="space-y-5">
            <DatePicker
              unitSlug={slug}
              minStay={minStay}
              checkIn={checkIn}
              checkOut={checkOut}
              onChange={onDatesChange}
              refreshKey={calendarKey}
            />
            <div className="space-y-3">
              <div>
                <div className="text-sm font-medium text-brand-charcoal mb-1">
                  Guests
                </div>
                <GuestSelector
                  value={guests}
                  onChange={setGuests}
                  max={unit.maxGuests || 1}
                />
              </div>
              {unit.petsAllowed && maxPets > 0 && (
                <div>
                  <div className="text-sm font-medium text-brand-charcoal mb-1">
                    Pets
                  </div>
                  <GuestSelector
                    value={pets}
                    onChange={setPets}
                    min={0}
                    max={maxPets}
                    singularLabel="pet"
                    pluralLabel="pets"
                  />
                </div>
              )}
            </div>

            {guests > unit.maxGuests && (
              <p role="alert" className="text-sm text-red-800">
                Your search was for {guests} guests. This stay sleeps{" "}
                {unit.maxGuests}; change the group size or{" "}
                <a className="underline" href="/book-the-farm">
                  consider the Farm
                </a>
                .
              </p>
            )}
            <PriceSummary
              quote={quote}
              state={quoteState}
              error={quoteError}
              checkIn={checkIn}
              checkOut={checkOut}
            />

            {datesHint && (
              <p role="alert" className="text-sm font-medium text-red-800">
                {datesHint}
              </p>
            )}
            {/* Off only while a price loads, or when the message just above
                already says why these dates cannot be requested. */}
            <button
              type="button"
              disabled={
                !!checkIn &&
                !!checkOut &&
                (quoteState !== "ok" || guests > unit.maxGuests)
              }
              onClick={() => {
                if (!checkIn || !checkOut) return setTried("dates");
                setError(null);
                setTried(null);
                goToStep("details", "push");
              }}
              className="btn btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {checkIn && checkOut && quoteState === "loading"
                ? "Checking price…"
                : "Continue"}
            </button>
            <p className="text-xs text-center text-brand-stone">
              You won&apos;t be charged yet.
            </p>
          </div>
        )}

        {step !== "dates" && !currentQuote && (
          <p className="text-sm text-brand-stone" role="status">
            {quote
              ? "Checking the price for your changes…"
              : "Loading your request…"}
          </p>
        )}

        {step === "details" && currentQuote && (
          <form
            className="space-y-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (!firstDetailError) {
                setTried(null);
                return goToStep("payment", "push");
              }
              // Say what is missing under each field and go to the first one.
              setTried("details");
              document
                .getElementById(`${fieldId}-${firstDetailError}`)
                ?.focus();
            }}
          >
            <StaySummary quote={currentQuote} />
            <Field
              id={`${fieldId}-name`}
              name="name"
              label="Full name"
              value={guestName}
              onChange={setGuestName}
              autoComplete="name"
              error={shown("name")}
              required
            />
            <Field
              id={`${fieldId}-email`}
              name="email"
              label="Email"
              type="email"
              value={guestEmail}
              onChange={setGuestEmail}
              autoComplete="email"
              error={shown("email")}
              required
            />
            <Field
              id={`${fieldId}-phone`}
              name="tel"
              label="Phone"
              type="tel"
              value={guestPhone}
              onChange={setGuestPhone}
              autoComplete="tel"
              error={shown("phone")}
              required
            />
            <label className="block">
              <span className="text-sm font-medium text-brand-charcoal">
                Message to your hosts (optional)
              </span>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="Who's coming, arrival time, anything we should know"
                className="mt-1 w-full rounded-sm border border-brand-sand p-3"
              />
            </label>

            <Policies policies={policies} />
            <div>
              <label className="flex items-start gap-3 text-sm">
                <input
                  id={`${fieldId}-accept`}
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                  className="mt-1"
                  aria-invalid={shown("accept") ? true : undefined}
                  aria-describedby={
                    shown("accept") ? `${fieldId}-accept-error` : undefined
                  }
                  required
                />
                <span>I agree to the cancellation policy and house rules.</span>
              </label>
              {shown("accept") && (
                <p
                  id={`${fieldId}-accept-error`}
                  className="mt-1 text-sm text-red-800"
                >
                  {shown("accept")}
                </p>
              )}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => goBack("dates")}
                className="btn btn-outline flex-1"
              >
                Back
              </button>
              <button type="submit" className="btn btn-primary flex-1">
                Continue
              </button>
            </div>
          </form>
        )}

        {step === "payment" && currentQuote && !firstDetailError && (
          <div className="space-y-4">
            <StaySummary quote={currentQuote} />
            <div className="border-t border-brand-sand pt-3 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium text-brand-charcoal">
                  Your details
                </span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => goBack("details")}
                  className="text-link"
                >
                  Edit
                </button>
              </div>
              <p className="mt-1 break-words text-brand-charcoal">
                {guestName.trim()}
                <br />
                {guestEmail.trim()}
                <br />
                {guestPhone.trim()}
              </p>
              <p className="mt-1 text-brand-stone">
                We reply to this email address, so check it is right.
              </p>
            </div>
            <SquarePayment ref={cardRef} onReadyChange={setCardReady} />
            <HumanCheck
              action="booking"
              onToken={setHumanToken}
              attempt={humanAttempt}
            />
            <p className="text-sm leading-relaxed text-brand-charcoal">
              We place a hold of {money(currentQuote.totalCents)} on your card
              and reply within {policies?.requestResponseHours ?? responseHours}{" "}
              hours. You&apos;re charged only when we confirm. If we can&apos;t
              host you, the hold is released.
            </p>
            {sendHint && (
              <p role="alert" className="text-sm font-medium text-red-800">
                {sendHint}
              </p>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => goBack("details")}
                className="btn btn-outline flex-1"
              >
                Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  if (!cardReady || needsHumanCheck) return setTried("payment");
                  setTried(null);
                  submit();
                }}
                className="btn btn-primary flex-[2] disabled:opacity-50"
              >
                {submitting
                  ? "Sending request…"
                  : `Request to book · ${money(currentQuote.totalCents)}`}
              </button>
            </div>
            <p className="text-xs text-center text-brand-stone">
              Payments are processed securely by Square.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function Field(props: {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  error?: string;
}) {
  return (
    <div>
      <label className="block">
        <span className="text-sm font-medium text-brand-charcoal">
          {props.label}
        </span>
        <input
          id={props.id}
          name={props.name}
          type={props.type ?? "text"}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          autoComplete={props.autoComplete}
          required={props.required}
          aria-invalid={props.error ? true : undefined}
          aria-describedby={props.error ? `${props.id}-error` : undefined}
          className={`mt-1 w-full rounded-sm border p-3 ${props.error ? "border-red-700" : "border-brand-sand"}`}
        />
      </label>
      {props.error && (
        <p id={`${props.id}-error`} className="mt-1 text-sm text-red-800">
          {props.error}
        </p>
      )}
    </div>
  );
}

function StaySummary({ quote }: { quote: Quote }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm rounded-sm bg-brand-cream/60 p-3">
      <span className="min-w-0 flex-1 basis-40">
        {pretty(quote.checkIn)} → {pretty(quote.checkOut)} · {quote.guests}{" "}
        guest{quote.guests > 1 ? "s" : ""}
        {quote.pets ? ` · ${quote.pets} pet${quote.pets > 1 ? "s" : ""}` : ""}
      </span>
      <strong className="whitespace-nowrap">{money(quote.totalCents)}</strong>
    </div>
  );
}

function PriceSummary({
  quote,
  state,
  error,
  checkIn,
  checkOut,
}: {
  quote: Quote | null;
  state: string;
  error: string | null;
  checkIn?: string;
  checkOut?: string;
}) {
  if (!checkIn || !checkOut) return null;
  if (state === "loading" && !quote)
    return <p className="text-sm text-brand-stone">Checking price…</p>;
  if (state === "error") return <p className="text-sm text-red-700">{error}</p>;
  if (!quote) return null;

  const avg = Math.round(quote.lodgingCents / quote.numNights);
  const varied = new Set(quote.nights.map((n) => n.rateCents)).size > 1;
  return (
    <div
      className={`rounded-sm border border-brand-sand p-4 space-y-2 text-sm ${state === "loading" ? "opacity-60" : ""}`}
    >
      {state === "unavailable" && (
        <p className="text-red-700 font-medium">
          Those dates were just taken. Please pick different dates.
        </p>
      )}
      <Row
        label={`${varied ? "Avg. " : ""}${money(avg)} × ${quote.numNights} night${quote.numNights > 1 ? "s" : ""}`}
        value={quote.lodgingCents}
      />
      {quote.extraGuestCents > 0 && (
        <Row
          label={`Extra guests (${quote.extraGuests})`}
          value={quote.extraGuestCents}
        />
      )}
      {quote.petCents > 0 && <Row label="Pet fee" value={quote.petCents} />}
      {quote.cleaningCents > 0 && (
        <Row label="Cleaning fee" value={quote.cleaningCents} />
      )}
      {quote.taxes.map((t) => (
        <Row
          key={t.name}
          label={`${t.name} (${t.ratePercent}%)`}
          value={t.amountCents}
        />
      ))}
      <div className="border-t border-brand-sand pt-2 flex justify-between font-semibold text-base">
        <span>Total</span>
        <span>{money(quote.totalCents)}</span>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-brand-charcoal/80">{label}</span>
      <span className="whitespace-nowrap">{money(value)}</span>
    </div>
  );
}

function Policies({ policies }: { policies: GuestPolicies | null }) {
  if (!policies) return null;
  const times = [
    policies.checkInTime && `Check-in ${policies.checkInTime}`,
    policies.checkOutTime && `check-out ${policies.checkOutTime}`,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="space-y-2 text-sm">
      {times && <p className="text-brand-charcoal/80">{times}</p>}
      {policies.cancellationPolicy && (
        <details className="rounded-sm border border-brand-sand p-3" open>
          <summary className="font-medium cursor-pointer">
            Cancellation policy
          </summary>
          <p className="mt-2 whitespace-pre-wrap text-brand-charcoal/80">
            {policies.cancellationPolicy}
          </p>
        </details>
      )}
      {policies.houseRules && (
        <details className="rounded-sm border border-brand-sand p-3">
          <summary className="font-medium cursor-pointer">House rules</summary>
          <p className="mt-2 whitespace-pre-wrap text-brand-charcoal/80">
            {policies.houseRules}
          </p>
        </details>
      )}
    </div>
  );
}
