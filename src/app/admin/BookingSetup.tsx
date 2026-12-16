import { checkoutSetup } from "@/lib/booking/readiness";
import { releasedWeekends } from "@/lib/booking/weekends";
import { todayAtProperty } from "@/lib/booking/dates";

export default async function BookingSetup() {
  const setup = checkoutSetup();
  const releases = await releasedWeekends(todayAtProperty()).catch(() => null);
  const checks = [
    ["Weekend calendar", releases ? releases.length + " upcoming weekends released" : "Check database and migration 004"],
    ["Stay inquiries", setup.messages ? "Form configured" : "Email and phone fallback"],
    ["Square", setup.square ? (setup.live ? "Live configuration" : "Sandbox configuration") : "Missing or mismatched settings"],
    ["Scheduled calendar imports", setup.scheduled ? "Endpoint secret set" : "Missing endpoint secret"],
  ];
  return (
    <section className="mb-10 border border-brand-sand p-6">
      <h2 className="text-3xl">Booking setup</h2>
      <p className="mt-2">Farm weekends use host quotes. Individual checkout settings are {setup.ready ? "in place" : "incomplete"}.</p>
      <dl className="my-4">
        {checks.map(([name, result]) => (
          <div className="border-b border-brand-sand flex flex-wrap justify-between gap-2 py-3" key={name}>
            <dt className="font-semibold">{name}</dt><dd>{result}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm">These checks cover configuration only. Verify calendar imports, delivery and payment handling before enabling a stay.</p>
    </section>
  );
}
