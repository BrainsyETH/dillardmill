import { expect, it, vi } from "vitest";
import { connectionConfig } from "./connection.mjs";
import { sql } from "./client";

it("always verifies the server, whatever the address asks for", () => {
  const { ssl, connectionString } = connectionConfig("postgresql://postgres.ref:p%40ss@aws-0-us-east-1.pooler.supabase.com:6543/postgres?sslmode=no-verify");
  expect(ssl).toMatchObject({ rejectUnauthorized: true, ca: expect.stringContaining("BEGIN CERTIFICATE") });
  expect(connectionString).toBe("postgresql://postgres.ref:p%40ss@aws-0-us-east-1.pooler.supabase.com:6543/postgres");
  expect(connectionConfig("postgres://u:p@db.example.com/x").ssl).toEqual({ rejectUnauthorized: true });
  expect(connectionConfig("postgres://u:p@supabase.com.example.org/x").ssl).toEqual({ rejectUnauthorized: true });
  expect(connectionConfig("postgres://u:p@localhost/x").ssl).toBe(false);
});

it("sends values as parameters and fails only when awaited without a database", async () => {
  vi.stubEnv("DATABASE_URL", "");
  const query = sql`SELECT ${"a'b"} WHERE ${1} = 1`;
  expect(query).toMatchObject({ text: "SELECT $1 WHERE $2 = 1", values: ["a'b", 1] });
  await expect(query).rejects.toThrow("Database is not configured.");
  vi.unstubAllEnvs();
});
