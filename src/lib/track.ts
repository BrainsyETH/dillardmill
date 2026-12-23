type Analytics = (type: "event", event: { name: string; data?: Record<string, string> }) => void;

/** Count an action in Vercel Web Analytics. Never pass guest details. */
export function track(name: string, data?: Record<string, string>) {
  (window as Window & { va?: Analytics }).va?.("event", { name, data });
}
