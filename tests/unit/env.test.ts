import { afterEach, describe, expect, it, vi } from "vitest";

describe("environment validation", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("accepts a valid PostgreSQL connection URL", async () => {
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://test_user:test_password@localhost:5432/test_database",
    );

    const { env } = await import("@/lib/validation/env");

    expect(env.DATABASE_URL).toBe(
      "postgresql://test_user:test_password@localhost:5432/test_database",
    );
  });

  it("rejects a missing database URL", async () => {
    vi.stubEnv("DATABASE_URL", "");

    await expect(import("@/lib/validation/env")).rejects.toThrow();
  });

  it("rejects a malformed database URL", async () => {
    vi.stubEnv("DATABASE_URL", "not-a-valid-url");

    await expect(import("@/lib/validation/env")).rejects.toThrow();
  });
});