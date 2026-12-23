// Reminder timing and de-duplication against real Postgres (PGlite).

import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/test/pglite-sql";

const state = vi.hoisted(() => ({ sql: null as unknown }));
vi.mock("@/lib/db/client", () => ({
  get sql() {
    return state.sql;
  },
}));
vi.mock("@/lib/email/resend", () => ({
  sendOwnerRequestReminder: vi.fn(async () => true),
}));

import { remindOwnerOfWaitingRequests } from "./reminders";
import * as email from "@/lib/email/resend";
import { holdBooking, markRequested } from "@/lib/db/bookings";
import { quoteStay } from "./pricing";

type Db = Awaited<ReturnType<typeof createTestDb>>["db"];
let db: Db;
const reminder = vi.mocked(email.sendOwnerRequestReminder);
const HOUR = 3600_000;

/**
 * A request created `ageHours` ago that expires `leftHours` from now. Nights
 * are weekdays (Jan 2 and Jan 6, 2031), which individual stays can always take.
 */
async function request(night: number, ageHours: number, leftHours: number) {
  const day = (n: number) =>
    new Date(Date.UTC(2031, 0, 1 + n)).toISOString().slice(0, 10);
  const quote = quoteStay(
    { basePrice: 100, minStay: 1, maxGuests: 4, seasonalPricing: [] } as never,
    { checkIn: day(night), checkOut: day(night + 1), guests: 2, pets: 0 },
    [],
    "2030-01-01",
  );
  if (!quote.ok) throw new Error(JSON.stringify(quote));
  const held = await holdBooking({
    unitId: "unit-cottage",
    unitSlug: "cozy-cottage",
    unitName: "Cozy Cottage",
    quote: quote.quote,
    guestName: "Jordan Rivers",
    guestEmail: "jordan@example.com",
  });
  if (!held.ok) throw new Error("dates taken");
  await markRequested(
    held.booking.id,
    "sq-1",
    new Date(Date.now() + leftHours * HOUR),
  );
  await db.query("UPDATE bookings SET created_at = $1 WHERE id = $2", [
    new Date(Date.now() - ageHours * HOUR).toISOString(),
    held.booking.id,
  ]);
  return held.booking.id;
}

beforeEach(async () => {
  const created = await createTestDb();
  db = created.db;
  state.sql = created.sql;
  reminder.mockClear();
  reminder.mockResolvedValue(true);
});

describe("remindOwnerOfWaitingRequests", () => {
  it("reminds once, only in the last six hours of the window", async () => {
    await request(1, 4, 20); // plenty of time left
    const soon = await request(5, 19, 5);
    expect(await remindOwnerOfWaitingRequests()).toEqual({ reminded: 1 });
    expect(reminder).toHaveBeenCalledTimes(1);
    expect(reminder.mock.calls[0][0].id).toBe(soon);
    expect(reminder.mock.calls[0][1]).toMatch(/^4h 5\dm$/);

    expect(await remindOwnerOfWaitingRequests()).toEqual({ reminded: 0 });
    expect(reminder).toHaveBeenCalledTimes(1);
  });

  it("waits for the second half of a short response window", async () => {
    await request(1, 1, 3); // 4-hour window, 3 hours left
    expect(await remindOwnerOfWaitingRequests()).toEqual({ reminded: 0 });
    await request(5, 2.5, 1.5); // 4-hour window, 1.5 hours left
    expect(await remindOwnerOfWaitingRequests()).toEqual({ reminded: 1 });
  });

  it("skips requests already answered or past their deadline", async () => {
    const answered = await request(1, 20, 4);
    await db.query(
      "UPDATE bookings SET booking_status = 'confirmed' WHERE id = $1",
      [answered],
    );
    await request(5, 25, -1);
    expect(await remindOwnerOfWaitingRequests()).toEqual({ reminded: 0 });
    expect(reminder).not.toHaveBeenCalled();
  });

  it("tries again next run when the email could not be sent", async () => {
    await request(1, 20, 4);
    reminder.mockResolvedValueOnce(false);
    expect(await remindOwnerOfWaitingRequests()).toEqual({ reminded: 0 });
    expect(await remindOwnerOfWaitingRequests()).toEqual({ reminded: 1 });
    expect(reminder).toHaveBeenCalledTimes(2);
  });

  it("gives up on a slow email provider and sends the others", async () => {
    const slow = await request(1, 20, 4);
    const quick = await request(5, 20, 5);
    reminder.mockImplementation((b) =>
      b.id === slow ? new Promise<boolean>(() => {}) : Promise.resolve(true),
    );
    const started = Date.now();
    expect(await remindOwnerOfWaitingRequests({ timeoutMs: 50 })).toEqual({
      reminded: 1,
    });
    expect(Date.now() - started).toBeLessThan(2000);
    expect(reminder.mock.calls.map(([b]) => b.id).sort()).toEqual(
      [slow, quick].sort(),
    );

    // The slow one was never marked, so the next run picks it up.
    reminder.mockReset();
    reminder.mockResolvedValue(true);
    expect(await remindOwnerOfWaitingRequests()).toEqual({ reminded: 1 });
    expect(reminder.mock.calls[0][0].id).toBe(slow);
  });

  it("a run that is cut short loses nothing", async () => {
    const id = await request(1, 20, 4);
    reminder.mockRejectedValueOnce(new Error("function stopped"));
    expect(await remindOwnerOfWaitingRequests()).toEqual({ reminded: 0 });
    const { rows } = await db.query(
      "SELECT reminder_sent_at FROM bookings WHERE id = $1",
      [id],
    );
    expect(rows).toEqual([{ reminder_sent_at: null }]);
    expect(await remindOwnerOfWaitingRequests()).toEqual({ reminded: 1 });
  });
});
