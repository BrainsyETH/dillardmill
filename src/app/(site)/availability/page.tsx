import Link from "next/link";
import Image from "next/image";
import { getAllUnits } from "@/lib/stays/queries";
import { UnitCard } from "@/components/units/UnitCard";
import AvailabilitySearch from "@/components/booking/AvailabilitySearch";
import { getAllBookableUnits, getBookingSettings } from "@/lib/booking/units";
import { conflictingUnits } from "@/lib/booking/inventory";
import { syncUnitIfStale } from "@/lib/calendar/sync";
import { isRangeFree } from "@/lib/db/availability";
import { farmEstimateText } from "@/lib/booking/farm-rates";
import { quoteStay, type Quote } from "@/lib/booking/pricing";
import { todayAtProperty } from "@/lib/booking/dates";
import { groupNeedsFarm, matchesStay, parseStaySearch } from "@/lib/booking/search";
import { photo } from "@/lib/content/property";
export const metadata = {
  title: "Find your stay | Pine Valley at Dillard Mill",
  description:
    "Compare the cottage and vintage trailers at Pine Valley. Find the right beds, bathrooms, and dates for your group.",
};
export const dynamic = "force-dynamic";
export default async function Lodging({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [all, raw] = await Promise.all([getAllUnits(), searchParams]);
  const params = Object.fromEntries(
    ["checkIn", "checkOut", "guests", "pets"].map((k) => [
      k,
      typeof raw[k] === "string" ? (raw[k] as string) : "",
    ]),
  );
  const search = parseStaySearch(params);
  const farmRate = farmEstimateText(search.guests);
  const candidates = search.error
    ? []
    : all.filter((u) => matchesStay(u, search));
  const results = new Map<
    string,
    { available?: boolean; quote?: Quote; notice?: string }
  >();
  if (search.hasDates && candidates.length > 0) {
    try {
      const [bookable, settings] = await Promise.all([
        getAllBookableUnits(),
        getBookingSettings(),
      ]);
      const inventory = [
        ...new Map(
          candidates
            .flatMap((u) => {
              const unit = bookable.find((b) => b._id === u._id);
              return unit ? conflictingUnits(unit, bookable) : [];
            })
            .map((u) => [u._id, u]),
        ).values(),
      ];
      await Promise.all(inventory.map((u) => syncUnitIfStale(u, 15)));
      await Promise.all(
        candidates.map(async (u) => {
          const unit = bookable.find((b) => b._id === u._id);
          if (!unit?.directBookingEnabled) {
            results.set(u._id, {
              notice: "Ask us to confirm availability and a quote",
            });
            return;
          }
          const priced = quoteStay(
            unit,
            {
              checkIn: params.checkIn,
              checkOut: params.checkOut,
              guests: search.guests,
              pets: search.pets,
            },
            settings.taxRates,
            todayAtProperty(),
          );
          if (!priced.ok) {
            results.set(u._id, { notice: priced.error });
            return;
          }
          try {
            results.set(u._id, {
              available: await isRangeFree(
                u._id,
                params.checkIn,
                params.checkOut,
                conflictingUnits(unit, bookable).map((i) => i._id),
              ),
              quote: priced.quote,
            });
          } catch {
            results.set(u._id, {
              notice: "Ask us to confirm availability for these dates",
            });
          }
        }),
      );
    } catch {
      for (const u of candidates)
        results.set(u._id, {
          notice: "Ask us to confirm availability and a quote",
        });
    }
  }
  const visible = candidates.filter(
    (u) => results.get(u._id)?.available !== false,
  );
  const query = new URLSearchParams(
    Object.entries(params).filter(([, v]) => !!v),
  ).toString();
  const farm = all.find((unit) => unit.isWholeProperty);
  const farmFirst = groupNeedsFarm(all, search);
  const farmUrl = farm
    ? `/lodging/${encodeURIComponent(farm.slug.current)}${query ? `?${query}` : ""}`
    : "";
  const farmPhoto = photo("bb46c51f3e11");
  return (
    <div className="page-shell section-space">
      <p className="eyebrow mb-4">Find your place at Pine Valley</p>
      <div className="grid md:grid-cols-2 gap-6 items-end">
        <h1 className="page-title">Find a stay</h1>
        <p className="text-lg leading-relaxed max-w-lg">
          Choose a cottage or vintage trailer, or bring everyone together
          for a weekend on the farm.
        </p>
      </div>
      <AvailabilitySearch initial={params} />
      {search.error ? (
        <p role="alert" className="text-red-800 mb-8">
          {search.error}
        </p>
      ) : visible.length ? (
        <p className="text-sm text-brand-stone mb-8" aria-live="polite">
          {visible.length} {visible.length === 1 ? "individual stay" : "individual stays"}
          {search.hasDates && ` · ${search.nights} ${search.nights === 1 ? "night" : "nights"}`}
          {` · ${search.guests} ${search.guests === 1 ? "guest" : "guests"}`}
        </p>
      ) : null}
      {!!visible.length && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-14">
          {visible.map((u) => (
            <UnitCard
              key={u._id}
              unit={u}
              searchQuery={query}
              quote={results.get(u._id)?.quote}
              notice={results.get(u._id)?.notice}
            />
          ))}
        </div>
      )}
      {!visible.length && !search.error && !farmFirst && (
        <div className="py-8 max-w-xl">
          <h2 className="text-3xl mb-4">Let’s find another way.</h2>
          <p className="leading-relaxed">
            No individual stay fits these dates, group size, pets, and
            minimum-stay rules. Try other dates, or ask us about combining
            stays.
          </p>
          <Link
            href={`/inquire?${query}`}
            className="text-link inline-block mt-5"
          >
            Ask us to help ↗
          </Link>
        </div>
      )}
      {farm && !search.error && (
        <section
          className={`grid md:grid-cols-2 gap-8 lg:gap-14 items-center ${
            farmFirst ? "" : "mt-16 pt-10 border-t border-brand-sand"
          }`}
        >
          <div className="md:order-2">
            <p className="eyebrow mb-4">
              {farmFirst ? `For your group of ${search.guests}` : "For the whole group"}
            </p>
            <h2 className="section-title mb-5">Book the Farm</h2>
            <p className="leading-relaxed mb-5">
              Eight stays with 17 beds, room for up to 50 overnight guests
              with camping, and 30 dinner seats in the TT Café.
            </p>
            <p className="mb-5">
              {farmRate && `${farmRate}. `}The barn is included for weddings.
            </p>
            <div className="flex items-center flex-wrap gap-5">
              <Link href={`${farmUrl}#stay-request`} className="btn btn-primary">
                {search.hasDates ? "Request these dates" : "Request dates"}
              </Link>
              <a href="/booking-request" className="text-link">
                Rates
              </a>
            </div>
          </div>
          <div className="relative aspect-[16/10]">
            <Image
              src={farmPhoto.src}
              alt={farmPhoto.alt}
              fill
              sizes="(max-width: 767px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
        </section>
      )}
    </div>
  );
}
