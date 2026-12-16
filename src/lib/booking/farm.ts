// Published Friday–Sunday package. Never use an estimate to authorize a card.
export function farmEstimate(guests: number, pets: number) {
  if (!Number.isInteger(guests) || guests < 1 || guests > 50 ||
      !Number.isInteger(pets) || pets < 0 || pets > 5) return null;
  const additional = Math.max(0, Math.min(guests, 30) - 10);
  const campers = Math.max(0, guests - 30);
  const petFee = pets > 0 ? 50 : 0;
  return { additional, campers, petFee, subtotal: 1600 + additional * 100 + campers * 40 + petFee };
}
