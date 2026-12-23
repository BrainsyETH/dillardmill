import { afterEach, describe, expect, it, vi } from "vitest";
import { siteConfig } from "@/lib/seo";
import { allowedHostnames, verifyHuman } from "./turnstile";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe("Turnstile server verification", () => {
  it("fails closed when production protection is unconfigured", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    expect((await verifyHuman("", "booking"))?.status).toBe(503);
  });
  it("requires a token when configured", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
    expect((await verifyHuman("", "booking"))?.status).toBe(400);
  });
  it("rejects an invalid, wrong-action, or wrong-host token", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
    vi.stubEnv("TURNSTILE_ALLOWED_HOSTNAMES", "dillardmill.com");
    for (const result of [
      { success: false },
      { success: true, action: "inquiry", hostname: "dillardmill.com" },
      { success: true, action: "booking", hostname: "attacker.example" },
    ]) {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => Response.json(result)),
      );
      expect((await verifyHuman("test-token", "booking"))?.status).toBe(400);
    }
  });
  it("accepts only a verified token for this action and host", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
    vi.stubEnv("TURNSTILE_ALLOWED_HOSTNAMES", "dillardmill.com");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          success: true,
          action: "booking",
          hostname: "dillardmill.com",
        }),
      ),
    );
    expect(await verifyHuman("test-token", "booking")).toBeNull();
  });
  it("always accepts the address this app is served on, plus the listed hosts", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
    const host = new URL(siteConfig.url).hostname;
    const verify = async (hostname: string) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => Response.json({ success: true, action: "booking", hostname })),
      );
      return (await verifyHuman("test-token", "booking"))?.status ?? 200;
    };
    for (const listed of ["", "dillardmill.com,www.dillardmill.com", " dillardmill.com , "]) {
      vi.stubEnv("TURNSTILE_ALLOWED_HOSTNAMES", listed);
      expect(await verify(host), listed).toBe(200);
      expect(await verify("dillardmill.com"), listed).toBe(200);
      expect(await verify("attacker.example"), listed).toBe(400);
      expect(await verify(""), listed).toBe(400);
    }
    expect(allowedHostnames()).not.toContain("");
  });
  it("fails closed when Cloudflare is unreachable", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("Offline");
      }),
    );
    expect((await verifyHuman("test-token", "booking"))?.status).toBe(503);
  });
});
