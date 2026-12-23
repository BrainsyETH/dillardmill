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

/** "Thu, Dec 24, 5:48 PM Central" — the property's own clock. */
export function formatDeadline(expires: string | Date | null): string | null {
  if (!expires) return null;
  return `${new Date(expires).toLocaleString("en-US", {
    timeZone: "America/Chicago",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })} Central`;
}
