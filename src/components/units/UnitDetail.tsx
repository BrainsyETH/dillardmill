"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { RentalUnit } from "@/lib/stays/types";
import {
  unitPhotos,
  stayDetails,
  sleepingArrangement,
} from "@/lib/content/property";
import { nightlyRate, petLimit } from "@/lib/stays/rates";
import { getUnitUrl } from "@/lib/utils/slugToUrl";
import { GalleryGrid } from "@/components/gallery/GalleryGrid";
import { ReservationOptions } from "@/components/forms/ReservationOptions";
import { GuestMessageForm } from "@/components/forms/GuestMessageForm";
import { BookingForm } from "@/components/booking/BookingForm";

function RequestPanel({
  unit,
  canInquire,
  responseHours,
}: {
  unit: RentalUnit;
  canInquire: boolean;
  responseHours: number;
}) {
  const params = useSearchParams();
  const guests = Number(params.get("guests"));
  if (unit.directBookingEnabled === false && !canInquire) {
    return (
      <div className="booking-panel p-5 sm:p-7">
        <ReservationOptions
          stay={unit.name}
          farm={unit.isWholeProperty}
          checkIn={params.get("checkIn") || ""}
          checkOut={params.get("checkOut") || ""}
          guests={params.get("guests") || ""}
          pets={params.get("pets") || ""}
          event={params.get("event") || ""}
          eventDate={params.get("eventDate") || ""}
          dayGuests={params.get("dayGuests") || ""}
        />
      </div>
    );
  }
  if (unit.directBookingEnabled === false)
    return (
      <div className="booking-panel p-5 sm:p-7">
        <h2 className="text-3xl mb-4">Request dates</h2>
        <p className="mb-6 text-sm leading-relaxed">
          Send your dates and group size. We’ll reply with availability and a
          quote.
        </p>
        <GuestMessageForm
          kind="inquiry"
          unitSlug={unit.slug.current}
          initialCheckIn={params.get("checkIn") || ""}
          initialCheckOut={params.get("checkOut") || ""}
          initialGuests={params.get("guests") || ""}
          initialPets={params.get("pets") || ""}
          initialEvent={params.get("event") || ""}
          initialEventDate={params.get("eventDate") || ""}
          initialDayGuests={params.get("dayGuests") || ""}
          units={[{ slug: unit.slug.current, name: unit.name, maxGuests: unit.maxGuests, maxPets: petLimit(unit) }]}
        />
      </div>
    );
  return (
    <BookingForm
      unit={unit}
      initialCheckIn={params.get("checkIn") || undefined}
      initialCheckOut={params.get("checkOut") || undefined}
      initialGuests={
        Number.isInteger(guests) && guests > 0 ? guests : undefined
      }
      initialPets={Number(params.get("pets")) || 0}
      responseHours={responseHours}
    />
  );
}
export function UnitDetail({
  unit,
  canInquire,
  responseHours = 24,
}: {
  unit: RentalUnit;
  canInquire: boolean;
  responseHours?: number;
}) {
  const panel = useRef<HTMLElement>(null);
  const [panelVisible, setPanelVisible] = useState(false);
  const info = stayDetails(unit.slug.current);
  const farm = Boolean(unit.isWholeProperty);
  useEffect(() => {
    if (!panel.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setPanelVisible(entry.isIntersecting),
      { threshold: 0.05 },
    );
    observer.observe(panel.current);
    return () => observer.disconnect();
  }, []);
  const rate = nightlyRate(unit);
  const about = getUnitUrl(unit.slug.current);
  const allStays = "/lodging"; // a full page load, so venue.js can keep the guest's dates
  // These stays have an illustrated page with the photographs and the full
  // description, so this one is only the request.
  if (info) {
    const image = unitPhotos(unit)[0];
    return (
      <div className="page-shell pt-6 pb-16">
        <a href={about} className="text-link inline-block mb-5">
          ← {farm ? "The Farm" : unit.name}
        </a>
        <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(380px,460px)] lg:items-start gap-7 lg:gap-16">
          <div>
            <h1 className="page-title mb-3">{unit.name}</h1>
            <p className="flex flex-wrap gap-x-5 gap-y-1">
              {(farm
                ? ["17 beds", "50 guests with camping", "Dinner for 30"]
                : [rate, `Sleeps ${unit.maxGuests}`, sleepingArrangement(unit), info.bath]
              ).filter(Boolean).map((fact) => (
                <span key={fact}>{fact}</span>
              ))}
            </p>
            {image && (
              <div className="relative hidden lg:block aspect-[4/3] mt-8">
                <Image
                  src={image.src}
                  alt={image.alt}
                  fill
                  sizes="55vw"
                  className="object-cover"
                />
              </div>
            )}
          </div>
          <aside id="stay-request" ref={panel} className="scroll-mt-6 min-w-0">
            <Suspense fallback={<p>Loading…</p>}>
              <RequestPanel unit={unit} canInquire={canInquire} responseHours={responseHours} />
            </Suspense>
            {unit.vrboUrl && (
              <a href={unit.vrboUrl} className="text-link inline-block mt-5" target="_blank" rel="noopener noreferrer">
                Book via Vrbo
              </a>
            )}
          </aside>
        </div>
      </div>
    );
  }
  return (
    <div className="page-shell pt-7 pb-16">
      <nav aria-label="Breadcrumb" className="text-sm mb-7">
        <Link className="underline underline-offset-4" href="/lodging">
          Stays
        </Link>
        <span className="mx-3" aria-hidden="true">
          /
        </span>
        {unit.name}
      </nav>
      <div className="mb-7">
        <p className="eyebrow mb-3">Pine Valley at Dillard Mill</p>
        <h1 className="page-title mb-5">{unit.name}</h1>
        <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <span>Sleeps {unit.maxGuests}</span>
          <span>{sleepingArrangement(unit)}</span>
          <span>{unit.bathrooms} bathrooms</span>
        </p>
      </div>
      {/* On wide screens the request panel starts beside the photographs, so
          the price and dates are on the first screen. On a phone the order is
          unchanged: photographs, the stay, then the panel. Columns keep their
          own height, so the bar below can tell when the panel has gone. */}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(340px,400px)] lg:items-start gap-10 xl:gap-16">
        <div>
          <div className="mb-10 lg:mb-14">
            <GalleryGrid images={unitPhotos(unit)} compact />
          </div>
          <h2 className="section-title mb-6">Settle in.</h2>
          <div className="prose-content text-lg">
            <p>{unit.shortDescription}</p>
          </div>
          <section className="mt-9 border-t border-brand-sand pt-8">
            <h2 className="text-3xl mb-5">The essentials</h2>
            <ul className="grid sm:grid-cols-2 gap-x-8 gap-y-3">
              {(unit.amenities || []).map((a) => (
                <li
                  key={a._id || a.name}
                  className="pb-3 border-b border-brand-sand text-sm"
                >
                  {a.name}
                </li>
              ))}
            </ul>
          </section>
          <section className="mt-9">
            <h2 className="text-3xl mb-4">Before you choose</h2>
            <p className="leading-relaxed">
              If you have questions about steps, bathroom access, or anything
              your group needs, talk with us before making a request.
            </p>
            <Link href="/contact" className="text-link inline-block mt-4">
              Ask your hosts ↗
            </Link>
          </section>
          <section className="border-t border-brand-sand pt-8 mt-10">
            <h2 className="text-3xl mb-4">Around Pine Valley</h2>
            <p className="leading-relaxed">
              The courtyard, the walk to Dillard Mill, and our access to Huzzah
              Creek are part of the stay.
            </p>
            <div className="flex flex-wrap gap-6 mt-5">
              <Link href="/map" className="text-link">
                Aerial map &amp; directions ↗
              </Link>
              <a href="/things-to-do" className="text-link">
                Things to do
              </a>
            </div>
          </section>
          {(unit.airbnbUrl || unit.vrboUrl) && (
            <p className="text-sm mt-8">
              Also listed on{" "}
              {unit.airbnbUrl && (
                <a
                  href={unit.airbnbUrl}
                  className="underline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Airbnb ↗
                </a>
              )}
              {unit.airbnbUrl && unit.vrboUrl && " and "}
              {unit.vrboUrl && (
                <a
                  href={unit.vrboUrl}
                  className="underline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Vrbo ↗
                </a>
              )}
            </p>
          )}
        </div>
        <aside id="stay-request" ref={panel} className="scroll-mt-28 min-w-0">
          <Suspense fallback={<p>Loading request form…</p>}>
            <RequestPanel unit={unit} canInquire={canInquire} responseHours={responseHours} />
          </Suspense>
        </aside>
      </div>
      <div className="border-t border-brand-sand mt-14 pt-8">
        <a href={allStays} className="text-link">
          ← Browse all stays
        </a>
      </div>
      {/* Shown at every width once the panel is out of view. It scrolls back
          to the panel without changing the address, which belongs to the
          request's current step. */}
      {!panelVisible && (
        <div className="fixed bottom-0 inset-x-0 z-30 bg-brand-cream border-t border-brand-sand shadow-sm">
          <div className="page-shell py-3 flex justify-between items-center gap-4">
            <span className="text-sm">
              {unit.name}
              {unit.directBookingEnabled !== false && rate && (
                <span className="text-brand-stone">
                  {" "}
                  · {rate}
                </span>
              )}
            </span>
            <a
              href="#stay-request"
              className="btn btn-primary shrink-0"
              onClick={(e) => {
                e.preventDefault();
                panel.current?.scrollIntoView({ block: "start" });
              }}
            >
              Request dates
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
