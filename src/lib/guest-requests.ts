import { siteConfig } from "@/lib/seo";

// Server-side only. A partial configuration must not offer a form that fails on submit.
export function canReceiveGuestMessages() {
  const hostname = new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://dillardmill.com",
  ).hostname;
  const hosts = (process.env.TURNSTILE_ALLOWED_HOSTNAMES || hostname)
    .split(",")
    .map((host) => host.trim());
  return Boolean(
    process.env.DATABASE_URL &&
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY &&
    process.env.TURNSTILE_SECRET_KEY &&
    process.env.RESEND_API_KEY &&
    hosts.includes(new URL(siteConfig.url).hostname)
  );
}
