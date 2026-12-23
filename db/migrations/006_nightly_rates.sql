-- Nightly rates set by the owner. Seasonal rates, fees and the online-requests
-- switch are left as they are in /admin.
UPDATE units SET base_price_cents = 14900, updated_at = now() WHERE slug = 'cozy-cottage';
UPDATE units SET base_price_cents = 12900, updated_at = now()
  WHERE slug IN ('original-airstream', 'the-sebastian');
