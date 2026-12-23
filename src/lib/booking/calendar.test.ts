import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { bookedNights, canCheckIn, canCheckOut, dayState, maxCheckOut } from './calendar';

// Airbnb guest Nov 10 → Nov 13 (nights 10, 11, 12).
const booked = bookedNights([{ start: '2026-11-10', end: '2026-11-13' }]);
const today = '2026-11-01';

describe('guest calendar rules', () => {
  it('blocks booked nights but allows check-in on the departure day', () => {
    expect(canCheckIn('2026-11-10', booked, 1, today)).toBe(false);
    expect(canCheckIn('2026-11-12', booked, 1, today)).toBe(false);
    expect(canCheckIn('2026-11-13', booked, 1, today)).toBe(true);
  });

  it('allows check-out on the next guest’s arrival day, not past it', () => {
    expect(maxCheckOut('2026-11-07', booked)).toBe('2026-11-10');
    expect(canCheckOut('2026-11-10', '2026-11-07', booked, 2)).toBe(true);
    expect(canCheckOut('2026-11-11', '2026-11-07', booked, 2)).toBe(false);
  });

  it('enforces minimum stay on both ends', () => {
    expect(canCheckOut('2026-11-08', '2026-11-07', booked, 2)).toBe(false);
    // Only 1 night free before the Airbnb stay: unusable with a 2-night minimum.
    expect(canCheckIn('2026-11-09', booked, 2, today)).toBe(false);
    expect(canCheckIn('2026-11-09', booked, 1, today)).toBe(true);
  });

  it('rejects past dates', () => {
    expect(canCheckIn('2026-10-31', booked, 1, today)).toBe(false);
  });

  it('shows a day a stay can end on as open, not booked', () => {
    // Nov 10 is the Airbnb guest's first night, and a fine day to check out.
    expect(dayState('2026-11-10', booked, 2, today)).toBe('checkout-only');
    expect(dayState('2026-11-10', booked, 1, today)).toBe('checkout-only');
    // Nov 11 and 12 have a booked night before them.
    expect(dayState('2026-11-11', booked, 1, today)).toBe('unavailable');
    expect(dayState('2026-11-12', booked, 2, today)).toBe('unavailable');
    // One free night before the booking: a stay can end there but not start.
    expect(dayState('2026-11-09', booked, 2, today)).toBe('checkout-only');
    expect(dayState('2026-11-09', booked, 1, today)).toBe('open');
    expect(dayState('2026-11-13', booked, 2, today)).toBe('open');
    expect(dayState('2026-10-31', booked, 1, today)).toBe('past');
  });

  it('marks a gap too small for the minimum stay as unavailable', () => {
    // Two bookings with one free night (Nov 13) between them.
    const tight = bookedNights([
      { start: '2026-11-10', end: '2026-11-13' },
      { start: '2026-11-14', end: '2026-11-16' },
    ]);
    expect(dayState('2026-11-13', tight, 2, today)).toBe('unavailable');
    expect(dayState('2026-11-14', tight, 2, today)).toBe('unavailable');
    expect(dayState('2026-11-13', tight, 1, today)).toBe('open');
    expect(dayState('2026-11-14', tight, 1, today)).toBe('checkout-only');
    // No stay can end on today.
    expect(dayState(today, bookedNights([{ start: today, end: '2026-11-03' }]), 1, today)).toBe('unavailable');
  });

  it('keeps the check-in and separates too-short days from valid check-outs', () => {
    const state = (date: string, minStay = 2) => dayState(date, booked, minStay, today, '2026-11-05');
    expect(state('2026-11-06')).toBe('too-short');
    expect(state('2026-11-07')).toBe('checkout');
    expect(state('2026-11-10')).toBe('checkout');
    expect(state('2026-11-06', 1)).toBe('checkout');
    // Beyond the booking a new stay can start; before the check-in too.
    expect(state('2026-11-11')).toBe('unavailable');
    expect(state('2026-11-13')).toBe('open');
    expect(state('2026-11-03')).toBe('open');
    expect(state('2026-11-05')).toBe('open');
    expect(state('2026-10-31')).toBe('past');
  });

  it('agrees with the check-in and check-out rules on every day', () => {
    for (const minStay of [1, 2, 3]) {
      for (let d = '2026-10-28'; d < '2026-11-25'; d = addDays(d, 1)) {
        const idle = dayState(d, booked, minStay, today);
        expect(idle === 'open', d).toBe(canCheckIn(d, booked, minStay, today));
        for (const checkIn of ['2026-11-01', '2026-11-07', '2026-11-13']) {
          expect(dayState(d, booked, minStay, today, checkIn) === 'checkout', d + ' from ' + checkIn)
            .toBe(canCheckOut(d, checkIn, booked, minStay));
        }
      }
    }
  });
});
