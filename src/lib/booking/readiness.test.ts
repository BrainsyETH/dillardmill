import { afterEach, describe, expect, it, vi } from "vitest";
import { checkoutSetup } from "./readiness";

vi.mock("@/lib/guest-requests", () => ({ canReceiveGuestMessages: () => true }));
afterEach(() => vi.unstubAllEnvs());

describe("individual payment configuration", () => {
  it("keeps preview cards in sandbox and rejects mismatched locations", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("SQUARE_ACCESS_TOKEN", "example");
    vi.stubEnv("SQUARE_LOCATION_ID", "location");
    vi.stubEnv("NEXT_PUBLIC_SQUARE_APPLICATION_ID", "example");
    vi.stubEnv("NEXT_PUBLIC_SQUARE_LOCATION_ID", "other");
    vi.stubEnv("CRON_SECRET", "example");
    vi.stubEnv("SQUARE_ENVIRONMENT", "sandbox");
    vi.stubEnv("NEXT_PUBLIC_SQUARE_ENVIRONMENT", "sandbox");
    expect(checkoutSetup().ready).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_SQUARE_LOCATION_ID", "location");
    expect(checkoutSetup().ready).toBe(true);
    vi.stubEnv("VERCEL_ENV", "production");
    expect(checkoutSetup().ready).toBe(false);
    vi.stubEnv("SQUARE_ENVIRONMENT", "production");
    expect(checkoutSetup().ready).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_SQUARE_ENVIRONMENT", "production");
    expect(checkoutSetup().ready).toBe(true);
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(checkoutSetup().ready).toBe(false);
  });
});
