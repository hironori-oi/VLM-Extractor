// ============================================================
// T-6.5: Fallback & Retry Type Definitions
// ============================================================

import type { AiProvider } from "./index";

/**
 * Configuration for a single model in the fallback chain.
 */
export interface FallbackModelConfig {
  provider: AiProvider;
  modelId: string;
  apiKey?: string;
  baseUrl?: string;
}

/**
 * Retry configuration for a single model attempt.
 */
export interface RetryConfig {
  /** Maximum number of retry attempts (default: 3) */
  maxRetries: number;
  /** Initial delay in milliseconds before first retry (default: 2000) */
  initialDelayMs: number;
  /** Multiplier for exponential backoff (default: 2) */
  backoffMultiplier: number;
}

/**
 * Full fallback chain configuration.
 */
export interface FallbackConfig {
  /** Primary model to attempt first */
  primary: FallbackModelConfig;
  /** Fallback models to try in order if primary fails */
  fallbacks: FallbackModelConfig[];
  /** Retry configuration per model */
  retry: RetryConfig;
}

/**
 * Result of a fallback execution.
 */
export interface FallbackResult<T> {
  /** The successful result data */
  data: T;
  /** Which model actually produced the result */
  usedModel: {
    provider: AiProvider;
    modelId: string;
  };
  /** Whether a fallback model was used (not the primary) */
  usedFallback: boolean;
  /** Total number of attempts across all models */
  totalAttempts: number;
  /** Errors encountered before success (if any) */
  errors: Array<{
    provider: AiProvider;
    modelId: string;
    error: string;
    attempt: number;
  }>;
}

/**
 * Default retry configuration.
 */
export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  initialDelayMs: 2000,
  backoffMultiplier: 2,
};
