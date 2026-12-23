/** "5h 12m" until a deadline; null when there is none, "no time" once passed. */
export function timeLeft(
  expires: string | Date | null,
  now: number = Date.now(),
): string | null {
  if (!expires) return null;
  const ms = new Date(expires).getTime() - now;
  if (ms <= 0) return "no time";
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  return h ? `${h}h ${m}m` : `${m} min`;
}
