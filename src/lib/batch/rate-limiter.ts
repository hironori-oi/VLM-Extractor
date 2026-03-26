/**
 * Rate limiter for batch processing.
 * Detects 429 responses and temporarily reduces concurrency.
 */

export interface RateLimiterConfig {
  /** Initial concurrency limit */
  initialConcurrency: number;
  /** Minimum concurrency when throttled */
  minConcurrency: number;
  /** Duration in ms to maintain reduced concurrency after a 429 */
  cooldownMs: number;
}

const DEFAULT_CONFIG: RateLimiterConfig = {
  initialConcurrency: 5,
  minConcurrency: 1,
  cooldownMs: 10_000,
};

export class RateLimiter {
  private config: RateLimiterConfig;
  private currentConcurrency: number;
  private throttledUntil: number = 0;
  private consecutiveRateLimits: number = 0;

  constructor(config?: Partial<RateLimiterConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.currentConcurrency = this.config.initialConcurrency;
  }

  /**
   * Get the current effective concurrency limit.
   */
  getConcurrency(): number {
    if (Date.now() < this.throttledUntil) {
      return this.currentConcurrency;
    }

    // Cooldown expired, restore concurrency
    if (this.currentConcurrency < this.config.initialConcurrency) {
      this.currentConcurrency = this.config.initialConcurrency;
      this.consecutiveRateLimits = 0;
    }

    return this.currentConcurrency;
  }

  /**
   * Report a rate limit (429) error.
   * Reduces concurrency and sets a cooldown period.
   */
  onRateLimit(): void {
    this.consecutiveRateLimits++;

    // Reduce concurrency by half, minimum 1
    this.currentConcurrency = Math.max(
      this.config.minConcurrency,
      Math.floor(this.currentConcurrency / 2)
    );

    // Extend cooldown for consecutive rate limits
    const cooldown =
      this.config.cooldownMs * Math.min(this.consecutiveRateLimits, 4);
    this.throttledUntil = Date.now() + cooldown;
  }

  /**
   * Report a successful request.
   * Helps recover from throttling.
   */
  onSuccess(): void {
    // If we are past the cooldown, consecutive counter will reset in getConcurrency
  }

  /**
   * Check if an error is a rate limit error (429).
   */
  static isRateLimitError(error: unknown): boolean {
    if (!(error instanceof Error)) return false;
    const msg = error.message.toLowerCase();
    const statusCode = getRateLimitStatusCode(error);
    return (
      statusCode === 429 ||
      msg.includes("429") ||
      msg.includes("rate limit") ||
      msg.includes("too many requests")
    );
  }

  /**
   * Get the delay to wait before the next request when throttled.
   */
  getThrottleDelay(): number {
    const now = Date.now();
    if (now < this.throttledUntil) {
      return this.throttledUntil - now;
    }
    return 0;
  }
}

function getRateLimitStatusCode(error: unknown): number | undefined {
  if (error && typeof error === "object") {
    if ("status" in error && typeof (error as Record<string, unknown>).status === "number") {
      return (error as Record<string, unknown>).status as number;
    }
    if ("statusCode" in error && typeof (error as Record<string, unknown>).statusCode === "number") {
      return (error as Record<string, unknown>).statusCode as number;
    }
  }
  return undefined;
}
