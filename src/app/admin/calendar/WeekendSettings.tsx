import { addDays } from "@/lib/booking/dates";
import { MAX_ADVANCE_DAYS } from "@/lib/booking/pricing";
import { isFriday, releasedWeekends } from "@/lib/booking/weekends";
import { changeWeekend } from "./weekends";

function label(friday: string) {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric",
  });
  return format.formatRange(new Date(friday), new Date(addDays(friday, 2)));
}

export default async function WeekendSettings({ today }: { today: string }) {
  const released = await releasedWeekends(today);
  const choices = Array.from({ length: MAX_ADVANCE_DAYS + 2 }, (_, n) => addDays(today, n - 1))
    .filter((day) => isFriday(day) && !released.includes(day));
  return (
    <section className="mb-10 border-b border-brand-sand pb-8">
      <h2 className="section-title text-2xl">Individual weekend stays</h2>
      <p className="mt-2 max-w-2xl text-sm">
        Friday and Saturday nights are reserved for the farm. Open a weekend for
        individual stays across all listings. Existing reservations, blocks and
        minimum stays still apply. Update other booking platforms separately.
      </p>
      {choices.length > 0 && (
        <form action={changeWeekend} className="my-5 flex flex-wrap items-end gap-3">
          <label className="field-label">Friday to Sunday
            <select className="field" name="friday" required defaultValue="">
              <option value="" disabled>Select weekend</option>
              {choices.map((day) => <option key={day} value={day}>{label(day)}</option>)}
            </select>
          </label>
          <button className="btn btn-primary" name="mode" value="open">Open weekend</button>
        </form>
      )}
      {released.length === 0 && <p className="text-sm">No upcoming weekends released.</p>}
      {released.map((day) => (
        <form key={day} action={changeWeekend} className="flex flex-wrap justify-between gap-2 py-2">
          <input type="hidden" name="friday" value={day} />
          <span>{label(day)}</span>
          <button className="underline" name="mode" value="close">Return to farm only</button>
        </form>
      ))}
    </section>
  );
}
