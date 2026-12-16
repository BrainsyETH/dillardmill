-- Only exceptions are stored. Closing a weekend never cancels an existing stay.
CREATE TABLE IF NOT EXISTS individual_weekends (
  friday date PRIMARY KEY CHECK (extract(isodow FROM friday) = 5),
  opened_at timestamptz NOT NULL DEFAULT now()
);

-- All dates are property-local calendar dates. Checkout is exclusive.
CREATE OR REPLACE FUNCTION farm_only_nights(arrival date, departure date)
RETURNS TABLE(night date) LANGUAGE sql STABLE AS $$
  SELECT arrival + i
  FROM generate_series(0, departure - arrival - 1) AS days(i)
  WHERE extract(isodow FROM arrival + i) IN (5, 6)
    AND NOT EXISTS (
      SELECT 1 FROM individual_weekends
      WHERE friday = arrival + i - (extract(isodow FROM arrival + i)::int - 5)
    )
  ORDER BY i
$$;

-- Recheck at insert after any external calendar refresh. Exclusion errors
-- follow the same handling as another guest winning the last available night.
CREATE OR REPLACE FUNCTION check_individual_weekend() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM units WHERE id = NEW.unit_id AND is_whole_property)
     AND EXISTS (SELECT 1 FROM farm_only_nights(NEW.check_in, NEW.check_out)) THEN
    RAISE EXCEPTION 'Weekend reserved for the farm' USING ERRCODE = '23P01';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS individual_weekend_guard ON bookings;
CREATE TRIGGER individual_weekend_guard BEFORE INSERT ON bookings
FOR EACH ROW WHEN (NEW.booking_status = 'pending_payment')
EXECUTE FUNCTION check_individual_weekend();
