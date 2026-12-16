import { FarmPlanner } from "@/components/booking/FarmPlanner";
import { farmAvailability } from "@/lib/booking/farm-availability";
import { farmOnlyRanges, farmOnlyMessage } from "@/lib/booking/weekends";
import { MAX_ADVANCE_DAYS, MAX_NIGHTS } from "@/lib/booking/pricing";
import { nightsBetween } from "@/lib/booking/dates";
import Link from "next/link";
import Image from "next/image";
import { getAllUnits } from "@/lib/stays/queries";
import { UnitCard } from "@/components/units/UnitCard";
import AvailabilitySearch from "@/components/booking/AvailabilitySearch";
import { getAllBookableUnits, getBookingSettings } from "@/lib/booking/units";
import { conflictingUnits } from "@/lib/booking/inventory";
import { syncUnitIfStale } from "@/lib/calendar/sync";
import { isRangeFree } from "@/lib/db/availability";
import { quoteStay, type Quote } from "@/lib/booking/pricing";
import { todayAtProperty } from "@/lib/booking/dates";
import { groupNeedsFarm, matchesStay, parseStaySearch } from "@/lib/booking/search";
import { photo } from "@/lib/content/property";
export const metadata = {
  title: "Book the Farm & individual stays | Pine Valley at Dillard Mill",
  description:
    "Plan a private weekend for your group or find an individual stay at Pine Valley.",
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
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => !!v)).toString();
  const individual = raw.stay === "individual";
  const nav = (
    <nav aria-label="Stay type" className="flex gap-6 mb-8 text-sm font-semibold">
      <Link className={!individual ? "border-b-2 pb-2" : ""} aria-current={!individual ? "page" : undefined} href="/availability">Book the Farm</Link>
      <Link className={individual ? "border-b-2 pb-2" : ""} aria-current={individual ? "page" : undefined} href="/availability?stay=individual">Individual stays</Link>
    </nav>
  );
  const error = search.error || (search.hasDates &&
    (search.nights > MAX_NIGHTS || nightsBetween(todayAtProperty(), params.checkIn) > MAX_ADVANCE_DAYS)
      ? "Please contact us for longer stays or dates more than 18 months away." : null);
  if (!individual) {
    const farmPhoto = photo("bb46c51f3e11");
    const problem = error || (search.hasDates && search.nights < 2 ? "Please choose at least two nights." : null);
    const status = !problem && search.hasDates ? await farmAvailability(params.checkIn, params.checkOut) : null;
    return (
      <div className="page-shell section-space">
        {nav}
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-16 items-start">
          <div>
            <p className="eyebrow mb-4">Pine Valley · 43 private acres</p>
            <h1 className="page-title mb-5">Book the Farm</h1>
            <p className="text-lg leading-relaxed mb-6">Bring everyone to Huzzah Creek. You’ll have all eight accommodations, the gathering spaces and room to camp. Guests 31–50 camp.</p>
            <div className="relative aspect-[16/9] mb-5">
              <Image src={farmPhoto.src} alt={farmPhoto.alt} fill sizes="(max-width: 1023px) 100vw, 50vw" className="object-cover" />
            </div>
            <Link href="/book-the-farm" className="text-link">Explore the farm ↗</Link>
            <p className="mt-5"><Link className="text-link" href="/inquire?unit=book-the-farm&event=barn">Planning a wedding or barn event? ↗</Link></p>
          </div>
          <div id="dates" className="scroll-mt-24 min-w-0">
            {problem && <p className="mb-5 text-red-800" role="alert">{problem}</p>}
            {status && (
              <div role="status" className="mb-6 p-5 bg-brand-cream border border-brand-sand">
                <p className="font-semibold">{params.checkIn} → {params.checkOut} · {search.guests} guests</p>
                <p className="my-2">{status === "taken" ? "The full farm is unavailable for these nights. Try other dates."
                  : status === "clear" ? "No conflicts found. Your hosts will confirm the dates and price."
                  : "Your hosts need to check these dates. Send an inquiry for availability and a quote."}</p>
                {status !== "taken" && <Link className="text-link" href={"/inquire?unit=book-the-farm&" + query}>Ask about these dates ↗</Link>}
              </div>
            )}
            <FarmPlanner key={query} initial={params} />
          </div>
        </div>
      </div>
    );
  }
  const largeGroup = groupNeedsFarm(all, search);
  let restriction = error || (largeGroup ? "Your group is larger than any single stay." : null);
  if (search.hasDates && !restriction) {
    try {
      if ((await farmOnlyRanges(params.checkIn, params.checkOut)).length) restriction = farmOnlyMessage;
    } catch {
      restriction = "We can’t check individual dates right now. Please contact the hosts.";
    }
  }
  const candidates = restriction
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
      const sync = await Promise.all(inventory.map((u) => syncUnitIfStale(u, 15)));
      if (sync.flat().some((r) => !r.success)) throw new Error("Refresh failed");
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
  return (
    <div className="page-shell section-space">
      {nav}
      <p className="eyebrow mb-4">Find your place at Pine Valley</p>
      <div className="grid md:grid-cols-2 gap-6 items-end">
        <h1 className="page-title">Individual stays</h1>
        <p className="text-lg leading-relaxed max-w-lg">
          Stay Sunday through Thursday, or check for a weekend we’ve opened for individual stays. Most weekends are reserved for the whole farm.
        </p>
      </div>
      <AvailabilitySearch initial={params} />
      {restriction ? (
        <p role="alert" className="text-red-800 mb-8">
          {restriction} <Link className="underline" href={"/availability?" + query}>Book the Farm</Link>
        </p>
      ) : (
        <p className="text-sm text-brand-stone mb-8" aria-live="polite">
          {visible.length} {visible.length === 1 ? "stay fits" : "stays fit"}{" "}
          your search
          {search.hasDates
            ? ` · ${search.nights} nights · ${search.guests} guests`
            : ""}
          . {search.hasDates && "Requests are confirmed by your hosts."}
        </p>
      )}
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
      {!visible.length && !restriction && (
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
    </div>
  );
}
