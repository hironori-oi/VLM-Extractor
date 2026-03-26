import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { RateLimiter } from "@/lib/batch/rate-limiter";

describe("RateLimiter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts with initial concurrency", () => {
    const limiter = new RateLimiter({ initialConcurrency: 5 });
    expect(limiter.getConcurrency()).toBe(5);
  });

  it("reduces concurrency on rate limit", () => {
    const limiter = new RateLimiter({
      initialConcurrency: 4,
      minConcurrency: 1,
      cooldownMs: 10_000,
    });

    limiter.onRateLimit();
    expect(limiter.getConcurrency()).toBe(2);
  });

  it("does not reduce below minimum concurrency", () => {
    const limiter = new RateLimiter({
      initialConcurrency: 2,
      minConcurrency: 1,
      cooldownMs: 10_000,
    });

    limiter.onRateLimit(); // 2 -> 1
    limiter.onRateLimit(); // stays at 1
    expect(limiter.getConcurrency()).toBe(1);
  });

  it("restores concurrency after cooldown expires", () => {
    const limiter = new RateLimiter({
      initialConcurrency: 4,
      minConcurrency: 1,
      cooldownMs: 10_000,
    });

    limiter.onRateLimit();
    expect(limiter.getConcurrency()).toBe(2);

    // Advance past cooldown
    vi.advanceTimersByTime(10_001);
    expect(limiter.getConcurrency()).toBe(4);
  });

  it("extends cooldown for consecutive rate limits", () => {
    const limiter = new RateLimiter({
      initialConcurrency: 8,
      minConcurrency: 1,
      cooldownMs: 5_000,
    });

    limiter.onRateLimit(); // 8 -> 4, cooldown = 5_000 * 1
    limiter.onRateLimit(); // 4 -> 2, cooldown = 5_000 * 2

    // After 5 seconds, still throttled due to extended cooldown
    vi.advanceTimersByTime(5_001);
    expect(limiter.getConcurrency()).toBe(2);

    // After 10 seconds, cooldown should have expired
    vi.advanceTimersByTime(5_000);
    expect(limiter.getConcurrency()).toBe(8);
  });

  it("returns throttle delay when rate limited", () => {
    const limiter = new RateLimiter({
      initialConcurrency: 4,
      minConcurrency: 1,
      cooldownMs: 10_000,
    });

    expect(limiter.getThrottleDelay()).toBe(0);

    limiter.onRateLimit();
    const delay = limiter.getThrottleDelay();
    expect(delay).toBeGreaterThan(0);
    expect(delay).toBeLessThanOrEqual(10_000);
  });

  it("returns zero throttle delay after cooldown", () => {
    const limiter = new RateLimiter({
      initialConcurrency: 4,
      minConcurrency: 1,
      cooldownMs: 5_000,
    });

    limiter.onRateLimit();
    vi.advanceTimersByTime(5_001);
    expect(limiter.getThrottleDelay()).toBe(0);
  });

  describe("isRateLimitError", () => {
    it("detects 429 status code", () => {
      const error = Object.assign(new Error("Too many requests"), {
        status: 429,
      });
      expect(RateLimiter.isRateLimitError(error)).toBe(true);
    });

    it("detects 429 in message", () => {
      expect(
        RateLimiter.isRateLimitError(new Error("429 Too Many Requests"))
      ).toBe(true);
    });

    it("detects rate limit text in message", () => {
      expect(
        RateLimiter.isRateLimitError(new Error("Rate limit exceeded"))
      ).toBe(true);
    });

    it("returns false for non-rate-limit errors", () => {
      expect(
        RateLimiter.isRateLimitError(new Error("Internal server error"))
      ).toBe(false);
    });

    it("returns false for non-Error values", () => {
      expect(RateLimiter.isRateLimitError("string")).toBe(false);
      expect(RateLimiter.isRateLimitError(null)).toBe(false);
    });
  });
});
