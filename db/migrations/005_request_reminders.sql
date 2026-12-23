-- One reminder to the owner when a booking request is close to its deadline.
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ;
