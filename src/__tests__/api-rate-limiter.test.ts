import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  RateLimiter as ApiRateLimiter,
  RATE_LIMIT_PRESETS,
  rateLimitHeaders,
  type RateLimitResult,
  type RateLimiterConfig,
} from "@/lib/security/rate-limiter";

describe("ApiRateLimiter", () => {
  let limiter: ApiRateLimiter;

  beforeEach(() => {
    vi.useFakeTimers();
    limiter = new ApiRateLimiter();
  });

  afterEach(() => {
    limiter.destroy();
    vi.useRealTimers();
  });

  describe("check", () => {
    const config: RateLimiterConfig = { maxRequests: 3, windowMs: 10_000 };

    it("allows requests within the limit", () => {
      const result = limiter.check("user1", config);
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(2);
      expect(result.limit).toBe(3);
    });

    it("decrements remaining count correctly", () => {
      limiter.check("user1", config);
      const result = limiter.check("user1", config);
      expect(result.remaining).toBe(1);
    });

    it("blocks requests exceeding the limit", () => {
      limiter.check("user1", config); // 1
      limiter.check("user1", config); // 2
      limiter.check("user1", config); // 3
      const result = limiter.check("user1", config); // 4 - should block
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });

    it("tracks different keys independently", () => {
      limiter.check("user1", config);
      limiter.check("user1", config);
      limiter.check("user1", config);

      const result = limiter.check("user2", config);
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(2);
    });

    it("resets after the window expires", () => {
      limiter.check("user1", config);
      limiter.check("user1", config);
      limiter.check("user1", config);

      // Advance past the window
      vi.advanceTimersByTime(10_001);

      const result = limiter.check("user1", config);
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(2);
    });

    it("uses default config when none provided", () => {
      const result = limiter.check("user1");
      expect(result.allowed).toBe(true);
      expect(result.limit).toBe(60); // default maxRequests
    });
  });

  describe("reset", () => {
    it("clears the rate limit for a key", () => {
      const config: RateLimiterConfig = { maxRequests: 1, windowMs: 60_000 };
      limiter.check("user1", config); // 1 - uses up the limit
      limiter.check("user1", config); // 2 - blocked

      limiter.reset("user1");

      const result = limiter.check("user1", config);
      expect(result.allowed).toBe(true);
    });
  });

  describe("cleanup", () => {
    it("removes expired entries during cleanup", () => {
      const config: RateLimiterConfig = { maxRequests: 10, windowMs: 5_000 };
      limiter.check("user1", config);
      limiter.check("user2", config);

      expect(limiter.size).toBe(2);

      // Advance past the window so entries expire
      vi.advanceTimersByTime(5_001);

      // Trigger cleanup via the internal interval (runs every 60s)
      vi.advanceTimersByTime(60_000);

      expect(limiter.size).toBe(0);
    });
  });

  describe("destroy", () => {
    it("clears the store and stops the cleanup interval", () => {
      limiter.check("user1");
      expect(limiter.size).toBe(1);

      limiter.destroy();
      expect(limiter.size).toBe(0);
    });
  });
});

describe("RATE_LIMIT_PRESETS", () => {
  it("has standard preset with 60 req/min", () => {
    expect(RATE_LIMIT_PRESETS.standard).toEqual({
      maxRequests: 60,
      windowMs: 60_000,
    });
  });

  it("has extraction preset with lower limits", () => {
    expect(RATE_LIMIT_PRESETS.extraction.maxRequests).toBeLessThan(
      RATE_LIMIT_PRESETS.standard.maxRequests
    );
  });

  it("has auth preset with longer window", () => {
    expect(RATE_LIMIT_PRESETS.auth.windowMs).toBeGreaterThan(
      RATE_LIMIT_PRESETS.standard.windowMs
    );
  });

  it("has all expected presets", () => {
    const keys = Object.keys(RATE_LIMIT_PRESETS);
    expect(keys).toContain("standard");
    expect(keys).toContain("extraction");
    expect(keys).toContain("auth");
    expect(keys).toContain("upload");
    expect(keys).toContain("export");
  });
});

describe("rateLimitHeaders", () => {
  it("returns correct header format", () => {
    const result: RateLimitResult = {
      allowed: true,
      remaining: 55,
      resetAt: 1700000000000,
      limit: 60,
    };

    const headers = rateLimitHeaders(result);
    expect(headers["X-RateLimit-Limit"]).toBe("60");
    expect(headers["X-RateLimit-Remaining"]).toBe("55");
    expect(headers["X-RateLimit-Reset"]).toBe("1700000000");
  });

  it("shows zero remaining when blocked", () => {
    const result: RateLimitResult = {
      allowed: false,
      remaining: 0,
      resetAt: 1700000060000,
      limit: 10,
    };

    const headers = rateLimitHeaders(result);
    expect(headers["X-RateLimit-Remaining"]).toBe("0");
    expect(headers["X-RateLimit-Limit"]).toBe("10");
  });
});
