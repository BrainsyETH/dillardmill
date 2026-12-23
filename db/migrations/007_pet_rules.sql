-- Pet rules set by the owner: $50 for each pet, once a stay. Up to five when a
-- group books the farm; the individual stays keep the limits on their Airbnb
-- listings. The farm has no cleaning fee.
UPDATE units SET pets_allowed = true, pet_fee_cents = 5000, updated_at = now(),
  max_pets = CASE slug WHEN 'book-the-farm' THEN 5 WHEN 'cozy-cottage' THEN 1 ELSE 2 END
  WHERE slug IN ('cozy-cottage', 'original-airstream', 'the-sebastian', 'book-the-farm');
UPDATE units SET cleaning_fee_cents = 0, updated_at = now() WHERE slug = 'book-the-farm';
