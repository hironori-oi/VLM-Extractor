/**
 * Batch state manager.
 * Manages cancellation flags and retry target extraction.
 */

/** In-memory store for cancel flags (per job) */
const cancelledJobs = new Set<string>();

/**
 * Request cancellation of a batch job.
 * Running documents will complete; queued ones will be skipped.
 */
export function requestCancellation(jobId: string): void {
  cancelledJobs.add(jobId);
}

/**
 * Check if a job has been cancelled.
 */
export function isCancelled(jobId: string): boolean {
  return cancelledJobs.has(jobId);
}

/**
 * Clear cancellation flag (e.g., after job completes or for retry).
 */
export function clearCancellation(jobId: string): void {
  cancelledJobs.delete(jobId);
}

/**
 * Determine the final batch job status based on document results.
 */
export function determineBatchStatus(
  totalDocuments: number,
  succeededCount: number,
  failedCount: number,
  wasCancelled: boolean
): "succeeded" | "partial" | "failed" | "cancelled" {
  if (wasCancelled) return "cancelled";
  if (succeededCount === totalDocuments) return "succeeded";
  if (succeededCount > 0) return "partial";
  return "failed";
}
