// ============================================================
// T-6.5: Retry strategy with exponential backoff
// ============================================================

import type { RetryConfig } from "@/types/fallback";
import { DEFAULT_RETRY_CONFIG } from "@/types/fallback";

/**
 * HTTP status codes that are safe to retry.
 */
const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

/**
 * Determine if an error is retryable.
 * Retries on: rate-limit (429), server errors (5xx), timeouts, network errors.
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof Error) {
    const message = error.message.toLowerCase();

    // Timeout errors
    if (
      message.includes("timeout") ||
      message.includes("timed out") ||
      message.includes("etimedout") ||
      message.includes("econnreset") ||
      message.includes("econnrefused") ||
      message.includes("fetch failed")
    ) {
      return true;
    }

    // Check for HTTP status in error properties
    const statusError = error as Error & { status?: number; statusCode?: number };
    const status = statusError.status ?? statusError.statusCode;
    if (typeof status === "number" && RETRYABLE_STATUS_CODES.has(status)) {
      return true;
    }

    // Check for status in message (e.g., "429 Too Many Requests")
    for (const code of RETRYABLE_STATUS_CODES) {
      if (message.includes(String(code))) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Calculate delay for a given attempt using exponential backoff.
 * attempt is 0-based: attempt 0 -> initialDelayMs, attempt 1 -> initialDelayMs * multiplier, etc.
 */
export function calculateBackoffDelay(
  attempt: number,
  config: RetryConfig = DEFAULT_RETRY_CONFIG
): number {
  return config.initialDelayMs * Math.pow(config.backoffMultiplier, attempt);
}

/**
 * Sleep for the specified number of milliseconds.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Execute a function with retry and exponential backoff.
 * Returns the result on success, or throws the last error after all retries are exhausted.
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  config: RetryConfig = DEFAULT_RETRY_CONFIG
): Promise<{ result: T; attempts: number }> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    try {
      const result = await fn();
      return { result, attempts: attempt + 1 };
    } catch (error) {
      lastError = error;

      // Don't retry on the last attempt or non-retryable errors
      if (attempt >= config.maxRetries || !isRetryableError(error)) {
        break;
      }

      const delay = calculateBackoffDelay(attempt, config);
      await sleep(delay);
    }
  }

  throw lastError;
}
