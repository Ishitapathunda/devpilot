import { describe, it, expect, vi } from "vitest";
import { hashPassword, verifyPassword } from "../src/services/auth.service.js";
import { withRetry } from "../src/utils/retry.js";
import { withTimeout, TimeoutError } from "../src/utils/withTimeout.js";
import { redact } from "../src/utils/redact.js";

describe("auth.service", () => {
  it("hashes and verifies a correct password", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(await verifyPassword("correct-horse-battery-staple", hash)).toBe(true);
  });

  it("rejects an incorrect password against the hash", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("produces different hashes for the same password (random salt)", async () => {
    const a = await hashPassword("same-password");
    const b = await hashPassword("same-password");
    expect(a).not.toBe(b);
  });
});

describe("withRetry", () => {
  it("returns the result on first success without retrying", async () => {
    const fn = vi.fn().mockResolvedValue("ok");
    const result = await withRetry(fn, { maxAttempts: 3 });
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("retries up to maxAttempts on failure, then throws", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("transient"));
    await expect(withRetry(fn, { maxAttempts: 3, baseDelayMs: 1 })).rejects.toThrow("transient");
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("does not retry when isRetryable returns false", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("validation error"));
    await expect(
      withRetry(fn, { maxAttempts: 3, baseDelayMs: 1, isRetryable: () => false }),
    ).rejects.toThrow("validation error");
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe("withTimeout", () => {
  it("resolves normally when the promise finishes in time", async () => {
    const result = await withTimeout(Promise.resolve("done"), 1000, "test-op");
    expect(result).toBe("done");
  });

  it("throws TimeoutError when the promise takes too long", async () => {
    const slow = new Promise((resolve) => setTimeout(resolve, 100));
    await expect(withTimeout(slow, 10, "slow-op")).rejects.toThrow(TimeoutError);
  });
});

describe("redact", () => {
  it("redacts keys that look sensitive", () => {
    const result = redact({ apiKey: "sk-12345", nested: { password: "hunter2" } }) as any;
    expect(result.apiKey).toBe("[REDACTED]");
    expect(result.nested.password).toBe("[REDACTED]");
  });

  it("leaves non-sensitive keys untouched", () => {
    const result = redact({ path: "src/index.js", count: 5 }) as any;
    expect(result.path).toBe("src/index.js");
    expect(result.count).toBe(5);
  });
});
