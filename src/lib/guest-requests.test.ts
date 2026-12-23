import { afterEach, expect, it, vi } from "vitest";
import { canReceiveGuestMessages } from "./guest-requests";

afterEach(() => vi.unstubAllEnvs());

it("offers the native guest form only with storage, delivery and verification configured", () => {
  const keys = [
    "DATABASE_URL",
    "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
    "TURNSTILE_SECRET_KEY",
    "RESEND_API_KEY",
  ];
  for (const key of keys) vi.stubEnv(key, "configured");
  expect(canReceiveGuestMessages()).toBe(true);
  for (const key of keys) {
    vi.stubEnv(key, "");
    expect(canReceiveGuestMessages(), key).toBe(false);
    vi.stubEnv(key, "configured");
  }
});

it("keeps the form on whichever hostnames are listed for the security check", () => {
  for (const key of ["DATABASE_URL", "NEXT_PUBLIC_TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY", "RESEND_API_KEY"])
    vi.stubEnv(key, "configured");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://dillardmill.com");
  for (const hosts of ["", "dillardmill.com,www.dillardmill.com", "app.dillardmill.com"]) {
    vi.stubEnv("TURNSTILE_ALLOWED_HOSTNAMES", hosts);
    expect(canReceiveGuestMessages(), hosts).toBe(true);
  }
});
