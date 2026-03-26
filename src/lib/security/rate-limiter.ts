/**
 * In-memory rate limiter for API endpoints.
 * Simple sliding-window counter implementation.
 *
 * For production use, replace with Upstash Redis or similar
 * distributed rate limiting solution.
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface RateLimiterConfig {
  /** Maximum number of requests allowed in the window */
  maxRequests: number;
  /** Time window in milliseconds */
  windowMs: number;
}

const DEFAULT_CONFIG: RateLimiterConfig = {
  maxRequests: 60,
  windowMs: 60_000, // 1 minute
};

/**
 * Preset configurations for different API types
 */
export const RATE_LIMIT_PRESETS = {
  /** Standard API endpoints */
  standard: { maxRequests: 60, windowMs: 60_000 },
  /** AI extraction endpoints (expensive operations) */
  extraction: { maxRequests: 10, windowMs: 60_000 },
  /** Authentication endpoints */
  auth: { maxRequests: 10, windowMs: 300_000 },
  /** File upload endpoints */
  upload: { maxRequests: 20, windowMs: 60_000 },
  /** Export endpoints */
  export: { maxRequests: 30, windowMs: 60_000 },
} as const;

export type RateLimitPreset = keyof typeof RATE_LIMIT_PRESETS;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  limit: number;
}

class RateLimiter {
  private store = new Map<string, RateLimitEntry>();
  private cleanupInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // Periodic cleanup of expired entries to prevent memory leaks
    this.cleanupInterval = setInterval(() => this.cleanup(), 60_000);
  }

  /**
   * Check if a request is allowed under the rate limit.
   * @param key Identifier for the rate limit bucket (e.g., IP address, user ID)
   * @param config Rate limit configuration
   */
  check(key: string, config: RateLimiterConfig = DEFAULT_CONFIG): RateLimitResult {
    const now = Date.now();
    const entry = this.store.get(key);

    // No existing entry or window has expired
    if (!entry || now >= entry.resetAt) {
      this.store.set(key, {
        count: 1,
        resetAt: now + config.windowMs,
      });
      return {
        allowed: true,
        remaining: config.maxRequests - 1,
        resetAt: now + config.windowMs,
        limit: config.maxRequests,
      };
    }

    // Within the window
    entry.count += 1;

    if (entry.count > config.maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetAt: entry.resetAt,
        limit: config.maxRequests,
      };
    }

    return {
      allowed: true,
      remaining: config.maxRequests - entry.count,
      resetAt: entry.resetAt,
      limit: config.maxRequests,
    };
  }

  /**
   * Reset the rate limit for a specific key.
   */
  reset(key: string): void {
    this.store.delete(key);
  }

  /**
   * Clean up expired entries from the store.
   */
  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (now >= entry.resetAt) {
        this.store.delete(key);
      }
    }
  }

  /**
   * Stop the cleanup interval (for testing).
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.store.clear();
  }

  /**
   * Get the current number of tracked keys (for monitoring).
   */
  get size(): number {
    return this.store.size;
  }
}

// Singleton instance
let instance: RateLimiter | null = null;

export function getRateLimiter(): RateLimiter {
  if (!instance) {
    instance = new RateLimiter();
  }
  return instance;
}

/**
 * Create rate limit response headers.
 */
export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
  };
}

/**
 * Convenience function to check rate limit and return headers.
 * Use in API route handlers.
 *
 * @example
 * ```ts
 * const { allowed, headers } = checkRateLimit(request, "extraction");
 * if (!allowed) {
 *   return errors.rateLimited("Too many requests");
 * }
 * // ... proceed with handler, add headers to response
 * ```
 */
export function checkRateLimit(
  request: Request,
  preset: RateLimitPreset = "standard"
): { allowed: boolean; headers: Record<string, string> } {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  const config = RATE_LIMIT_PRESETS[preset];
  const result = getRateLimiter().check(`${preset}:${ip}`, config);

  return {
    allowed: result.allowed,
    headers: rateLimitHeaders(result),
  };
}

// Export the class for testing
export { RateLimiter };
export type { RateLimiterConfig };
