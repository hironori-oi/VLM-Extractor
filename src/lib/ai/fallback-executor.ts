// ============================================================
// T-6.5: Fallback executor - primary model -> retry -> fallback
// ============================================================

import type {
  FallbackConfig,
  FallbackResult,
  FallbackModelConfig,
} from "@/types/fallback";
import { retryWithBackoff, isRetryableError } from "./retry-strategy";

/**
 * Execute an AI operation with fallback support.
 *
 * Flow:
 * 1. Try the primary model with retries
 * 2. If all retries fail, try each fallback model in order (also with retries)
 * 3. Returns the result along with metadata about which model was used
 *
 * @param config - The fallback chain configuration
 * @param operation - The async operation to execute with a given model config
 * @returns FallbackResult with the data and metadata
 */
export async function executeWithFallback<T>(
  config: FallbackConfig,
  operation: (model: FallbackModelConfig) => Promise<T>
): Promise<FallbackResult<T>> {
  const allModels = [config.primary, ...config.fallbacks];
  const errors: FallbackResult<T>["errors"] = [];
  let totalAttempts = 0;

  for (let modelIndex = 0; modelIndex < allModels.length; modelIndex++) {
    const model = allModels[modelIndex];
    const isPrimary = modelIndex === 0;

    try {
      const { result, attempts } = await retryWithBackoff(
        () => operation(model),
        config.retry
      );

      totalAttempts += attempts;

      return {
        data: result,
        usedModel: {
          provider: model.provider,
          modelId: model.modelId,
        },
        usedFallback: !isPrimary,
        totalAttempts,
        errors,
      };
    } catch (error) {
      // Count the failed attempts for this model (maxRetries + 1 initial)
      const failedAttempts = isRetryableError(error)
        ? config.retry.maxRetries + 1
        : 1;
      totalAttempts += failedAttempts;

      errors.push({
        provider: model.provider,
        modelId: model.modelId,
        error: error instanceof Error ? error.message : String(error),
        attempt: failedAttempts,
      });

      // If there are more models to try, continue
      if (modelIndex < allModels.length - 1) {
        console.warn(
          `[FallbackExecutor] ${model.provider}/${model.modelId} failed after ${failedAttempts} attempt(s). Trying next model...`
        );
        continue;
      }
    }
  }

  // All models exhausted
  const errorSummary = errors
    .map((e) => `${e.provider}/${e.modelId}: ${e.error}`)
    .join("; ");

  throw new Error(
    `All models failed. Tried ${allModels.length} model(s) with ${totalAttempts} total attempt(s). Errors: ${errorSummary}`
  );
}
