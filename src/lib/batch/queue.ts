/**
 * Simple concurrency limiter for batch processing.
 * Processes items with a configurable maximum parallelism using Promise.allSettled.
 */

export interface QueueResult<T> {
  results: PromiseSettledResult<T>[];
  succeeded: number;
  failed: number;
}

export interface QueueOptions {
  /** Maximum concurrent tasks */
  concurrency: number;
  /** Callback when a task completes (success or failure) */
  onTaskComplete?: (index: number, result: PromiseSettledResult<unknown>) => void;
  /** Function that returns current concurrency (for dynamic adjustment) */
  getConcurrency?: () => number;
  /** Check if processing should be cancelled */
  isCancelled?: () => boolean;
}

/**
 * Process an array of items with concurrency control.
 * Uses Promise.allSettled so a single failure does not stop the batch.
 */
export async function processWithConcurrency<TItem, TResult>(
  items: TItem[],
  processor: (item: TItem, index: number) => Promise<TResult>,
  options: QueueOptions
): Promise<QueueResult<TResult>> {
  const { onTaskComplete, getConcurrency, isCancelled } = options;
  const results: PromiseSettledResult<TResult>[] = new Array(items.length);
  let nextIndex = 0;
  let succeeded = 0;
  let failed = 0;

  async function runNext(): Promise<void> {
    while (nextIndex < items.length) {
      // Check cancellation
      if (isCancelled?.()) {
        // Mark remaining as rejected
        while (nextIndex < items.length) {
          const idx = nextIndex++;
          const cancelResult: PromiseSettledResult<TResult> = {
            status: "rejected",
            reason: new Error("Cancelled"),
          };
          results[idx] = cancelResult;
          failed++;
          onTaskComplete?.(idx, cancelResult);
        }
        return;
      }

      const currentIndex = nextIndex++;
      const item = items[currentIndex];

      try {
        const value = await processor(item, currentIndex);
        const settledResult: PromiseSettledResult<TResult> = {
          status: "fulfilled",
          value,
        };
        results[currentIndex] = settledResult;
        succeeded++;
        onTaskComplete?.(currentIndex, settledResult);
      } catch (error) {
        const settledResult: PromiseSettledResult<TResult> = {
          status: "rejected",
          reason: error,
        };
        results[currentIndex] = settledResult;
        failed++;
        onTaskComplete?.(currentIndex, settledResult);
      }
    }
  }

  // Start workers up to concurrency limit
  const concurrency = getConcurrency?.() ?? options.concurrency;
  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => runNext()
  );

  await Promise.allSettled(workers);

  return { results, succeeded, failed };
}
