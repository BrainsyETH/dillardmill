import { canReceiveGuestMessages } from "@/lib/guest-requests";

export function checkoutSetup() {
  const env = process.env;
  const live = env.SQUARE_ENVIRONMENT === "production";
  const square = Boolean(env.SQUARE_ACCESS_TOKEN && env.SQUARE_LOCATION_ID &&
    env.NEXT_PUBLIC_SQUARE_APPLICATION_ID &&
    env.SQUARE_LOCATION_ID === env.NEXT_PUBLIC_SQUARE_LOCATION_ID &&
    live === (env.NEXT_PUBLIC_SQUARE_ENVIRONMENT === "production"));
  const messages = canReceiveGuestMessages();
  const scheduled = Boolean(env.CRON_SECRET);
  return {
    square, live, messages, scheduled,
    ready: square && messages && scheduled &&
      !(env.VERCEL_ENV === "preview" && live) &&
      !(env.VERCEL_ENV === "production" && !live),
  };
}
