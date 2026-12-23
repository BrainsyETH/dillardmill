import Link from "next/link";
import { listBookings } from "@/lib/db/bookings";
import { getSyncStatus } from "@/lib/calendar/sync";
import { getAllBookableUnits } from "@/lib/booking/units";
import { sql } from "@/lib/db/client";
import { formatDay, formatStay } from "@/lib/booking/dates";
import { timeLeft } from "@/lib/admin/format";
import { expireRequests } from "@/lib/booking/service";

const PLATFORM: Record<string, string> = {
  airbnb: "Airbnb",
  hipcamp: "Hipcamp",
  vrbo: "VRBO",
};

/** What needs the owner today. Renders nothing when the database is not set up. */
export default async function AdminStatus({
  className = "",
}: {
  className?: string;
}) {
  // Don't list a request as waiting once its deadline has passed.
  await expireRequests().catch((e) =>
    console.error("expireRequests failed", e),
  );
  const data = await Promise.all([
    listBookings("action"),
    listBookings("upcoming"),
    getSyncStatus(),
    getAllBookableUnits(),
    sql`SELECT count(*)::int AS n FROM guest_messages
        WHERE NOT owner_notified AND created_at > now() - interval '30 days'`,
  ]).catch(() => null);
  if (!data) return null;
  const [waiting, upcoming, sync, units, undelivered] = data;

  const failing = sync
    .map((s) => ({ s, unit: units.find((u) => u._id === s.unit_id) }))
    // Ignore status rows left behind by a link that has since been removed.
    .filter(({ s, unit }) => s.last_error && unit?.icalUrls[s.source]);
  const missed = Number(undelivered[0]?.n ?? 0);
  const arrival = upcoming.find((b) => b.booking_status === "confirmed");
  const quiet = !waiting.length && !failing.length && !missed;

  return (
    <section
      aria-labelledby="admin-status"
      className={`mb-10 border border-brand-sand bg-white p-5 sm:p-6 ${className}`}
    >
      <h2 id="admin-status" className="text-2xl">
        {quiet ? "Nothing needs you right now" : "Needs you"}
      </h2>
      <ul className="mt-3 divide-y divide-brand-sand">
        {waiting.map((b, i) => (
          <li
            key={b.id}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3"
          >
            <span>
              <strong className="text-brand-copper">
                {timeLeft(b.expires_at)} left to answer
              </strong>{" "}
              · {b.guest_name}, {b.unit_name},{" "}
              {formatStay(b.check_in, b.check_out)}
            </span>
            <Link
              className={`btn ${i === 0 ? "btn-primary" : "btn-outline"}`}
              href={`/admin/bookings?focus=${encodeURIComponent(b.id)}`}
            >
              Review request
            </Link>
          </li>
        ))}
        {failing.map(({ s, unit }) => (
          <li
            key={`${s.unit_id}-${s.source}`}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3"
          >
            <span>
              <strong className="text-red-800">
                {PLATFORM[s.source] ?? s.source} calendar link is failing
              </strong>{" "}
              · {unit?.name}. Bookings made there may be missing from this site.
            </span>
            <Link className="btn btn-outline" href="/admin/calendar">
              Open calendars
            </Link>
          </li>
        ))}
        {missed > 0 && (
          <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
            <span>
              <strong className="text-red-800">
                {missed === 1
                  ? "1 guest message was"
                  : `${missed} guest messages were`}{" "}
                never emailed to you
              </strong>{" "}
              in the last 30 days. They are saved here.
            </span>
            <Link className="btn btn-outline" href="/admin/inquiries">
              Read messages
            </Link>
          </li>
        )}
        <li className="py-3 text-brand-stone">
          {arrival ? (
            <>
              Next arrival: {arrival.guest_name}, {arrival.unit_name},{" "}
              {formatDay(arrival.check_in)}.
            </>
          ) : (
            "No confirmed website bookings coming up."
          )}
        </li>
      </ul>
    </section>
  );
}
