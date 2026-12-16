import { afterEach, expect, it, vi } from "vitest";
import { canReceiveGuestMessages } from "./guest-requests";

afterEach(() => vi.unstubAllEnvs());

it("offers the native guest form only with storage, delivery and verification on the app host", () => {
  const keys = [
    "DATABASE_URL",
    "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
    "TURNSTILE_SECRET_KEY",
    "RESEND_API_KEY",
  ];
  for (const key of keys) vi.stubEnv(key, "configured");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://dillardmill.com");
  vi.stubEnv("TURNSTILE_ALLOWED_HOSTNAMES", "");
  expect(canReceiveGuestMessages()).toBe(false);
  vi.stubEnv("TURNSTILE_ALLOWED_HOSTNAMES", "dillardmill.com, app.dillardmill.com");
  expect(canReceiveGuestMessages()).toBe(true);
  for (const key of keys) {
    vi.stubEnv(key, "");
    expect(canReceiveGuestMessages(), key).toBe(false);
    vi.stubEnv(key, "configured");
  }
});
