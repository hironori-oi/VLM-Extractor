import { describe, it, expect } from "vitest";
import {
  isRetryableError,
  calculateBackoffDelay,
  retryWithBackoff,
} from "@/lib/ai/retry-strategy";
import type { RetryConfig } from "@/types/fallback";

describe("isRetryableError", () => {
  it("returns true for 429 status code in error property", () => {
    const error = Object.assign(new Error("Rate limit"), { status: 429 });
    expect(isRetryableError(error)).toBe(true);
  });

  it("returns true for 500 status code in error property", () => {
    const error = Object.assign(new Error("Server error"), { status: 500 });
    expect(isRetryableError(error)).toBe(true);
  });

  it("returns true for 502 status code", () => {
    const error = Object.assign(new Error("Bad gateway"), { statusCode: 502 });
    expect(isRetryableError(error)).toBe(true);
  });

  it("returns true for 503 status code", () => {
    const error = Object.assign(new Error("Service unavailable"), { status: 503 });
    expect(isRetryableError(error)).toBe(true);
  });

  it("returns true for 504 status code", () => {
    const error = Object.assign(new Error("Gateway timeout"), { status: 504 });
    expect(isRetryableError(error)).toBe(true);
  });

  it("returns true for timeout error message", () => {
    expect(isRetryableError(new Error("Request timed out"))).toBe(true);
  });

  it("returns true for ETIMEDOUT error", () => {
    expect(isRetryableError(new Error("connect ETIMEDOUT"))).toBe(true);
  });

  it("returns true for ECONNRESET error", () => {
    expect(isRetryableError(new Error("read ECONNRESET"))).toBe(true);
  });

  it("returns true for ECONNREFUSED error", () => {
    expect(isRetryableError(new Error("connect ECONNREFUSED"))).toBe(true);
  });

  it("returns true for fetch failed error", () => {
    expect(isRetryableError(new Error("fetch failed"))).toBe(true);
  });

  it("returns true for status code in message", () => {
    expect(isRetryableError(new Error("429 Too Many Requests"))).toBe(true);
  });

  it("returns false for 400 Bad Request", () => {
    const error = Object.assign(new Error("Bad request"), { status: 400 });
    expect(isRetryableError(error)).toBe(false);
  });

  it("returns false for 401 Unauthorized", () => {
    const error = Object.assign(new Error("Unauthorized"), { status: 401 });
    expect(isRetryableError(error)).toBe(false);
  });

  it("returns false for generic error", () => {
    expect(isRetryableError(new Error("Invalid JSON"))).toBe(false);
  });

  it("returns false for non-Error values", () => {
    expect(isRetryableError("string error")).toBe(false);
    expect(isRetryableError(null)).toBe(false);
    expect(isRetryableError(undefined)).toBe(false);
  });
});

describe("calculateBackoffDelay", () => {
  const config: RetryConfig = {
    maxRetries: 3,
    initialDelayMs: 2000,
    backoffMultiplier: 2,
  };

  it("returns initialDelayMs for attempt 0", () => {
    expect(calculateBackoffDelay(0, config)).toBe(2000);
  });

  it("returns 4000ms for attempt 1", () => {
    expect(calculateBackoffDelay(1, config)).toBe(4000);
  });

  it("returns 8000ms for attempt 2", () => {
    expect(calculateBackoffDelay(2, config)).toBe(8000);
  });

  it("uses default config when none provided", () => {
    // Default: initialDelayMs=2000, backoffMultiplier=2
    expect(calculateBackoffDelay(0)).toBe(2000);
    expect(calculateBackoffDelay(1)).toBe(4000);
  });
});

describe("retryWithBackoff", () => {
  const fastConfig: RetryConfig = {
    maxRetries: 2,
    initialDelayMs: 1, // Use 1ms for fast tests
    backoffMultiplier: 1,
  };

  it("returns result on first success", async () => {
    const fn = async () => "ok";
    const { result, attempts } = await retryWithBackoff(fn, fastConfig);
    expect(result).toBe("ok");
    expect(attempts).toBe(1);
  });

  it("retries on retryable error and eventually succeeds", async () => {
    let callCount = 0;
    const fn = async () => {
      callCount++;
      if (callCount < 3) {
        throw Object.assign(new Error("Server error"), { status: 500 });
      }
      return "recovered";
    };

    const { result, attempts } = await retryWithBackoff(fn, fastConfig);
    expect(result).toBe("recovered");
    expect(attempts).toBe(3);
  });

  it("throws after all retries exhausted on retryable error", async () => {
    const fn = async () => {
      throw Object.assign(new Error("Always failing"), { status: 503 });
    };

    await expect(retryWithBackoff(fn, fastConfig)).rejects.toThrow(
      "Always failing"
    );
  });

  it("does not retry non-retryable errors", async () => {
    let callCount = 0;
    const fn = async () => {
      callCount++;
      throw new Error("Invalid API key");
    };

    await expect(retryWithBackoff(fn, fastConfig)).rejects.toThrow(
      "Invalid API key"
    );
    expect(callCount).toBe(1);
  });
});
