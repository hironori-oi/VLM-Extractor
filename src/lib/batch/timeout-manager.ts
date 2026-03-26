/**
 * Timeout manager for batch processing.
 * Provides per-page and per-document timeout controls.
 */

/** Default timeout per page in milliseconds (30 seconds) */
const DEFAULT_PAGE_TIMEOUT_MS = 30_000;

/** Default maximum timeout per document in milliseconds (10 minutes) */
const DEFAULT_DOCUMENT_TIMEOUT_MS = 600_000;

export interface TimeoutConfig {
  /** Timeout per page in milliseconds */
  pageTimeoutMs?: number;
  /** Maximum timeout per document in milliseconds */
  documentTimeoutMs?: number;
}

/**
 * Calculate the timeout for a document based on its page count.
 * Each page gets up to `pageTimeoutMs`, capped at `documentTimeoutMs` total.
 */
export function calculateDocumentTimeout(
  pageCount: number | null,
  config?: TimeoutConfig
): number {
  const pageTimeout = config?.pageTimeoutMs ?? DEFAULT_PAGE_TIMEOUT_MS;
  const documentTimeout = config?.documentTimeoutMs ?? DEFAULT_DOCUMENT_TIMEOUT_MS;

  const pages = pageCount ?? 1;
  const calculated = pages * pageTimeout;

  return Math.min(calculated, documentTimeout);
}

/**
 * Execute a function with a timeout.
 * Rejects with a timeout error if the function does not complete within the specified time.
 */
export async function withTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
  label?: string
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(
          new Error(
            `Timeout after ${timeoutMs}ms${label ? `: ${label}` : ""}`
          )
        );
      }
    }, timeoutMs);

    fn()
      .then((result) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(result);
        }
      })
      .catch((error) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(error);
        }
      });
  });
}
