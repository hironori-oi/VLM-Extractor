// ============================================================
// PRJ-003 Phase 2: Batch Processing Type Definitions
// ============================================================

import type { BatchJobStatus, BatchDocumentStatus } from './index';

/**
 * Extended batch job with progress information.
 */
export interface BatchProgress {
  /** Job ID */
  job_id: string;
  /** Current status */
  status: BatchJobStatus;
  /** Total documents in the batch */
  total: number;
  /** Successfully processed documents */
  succeeded: number;
  /** Failed documents */
  failed: number;
  /** Currently processing */
  processing: number;
  /** Queued and waiting */
  queued: number;
  /** Overall progress percentage (0-100) */
  progress_percent: number;
  /** Estimated time remaining in seconds (null if not calculable) */
  estimated_remaining_seconds: number | null;
  /** Start time */
  started_at: string | null;
}

/**
 * Request to create a new batch extraction job.
 */
export interface BatchCreateRequest {
  /** Document IDs to process */
  document_ids: string[];
  /** Schema ID to use for extraction */
  schema_id: string;
  /** Whether to enable cascade extraction for the batch */
  cascade_enabled?: boolean;
}

/**
 * Response after creating a batch job.
 */
export interface BatchCreateResponse {
  /** Created job ID */
  job_id: string;
  /** Initial status */
  status: BatchJobStatus;
  /** Number of documents queued */
  total_documents: number;
}

/**
 * Status of a single document within a batch job.
 */
export interface BatchDocumentDetail {
  /** Document ID */
  document_id: string;
  /** File name */
  file_name: string;
  /** Processing status */
  status: BatchDocumentStatus;
  /** Error message if failed */
  error_message: string | null;
  /** Processing time in milliseconds */
  processing_time_ms: number | null;
  /** Extraction result ID (if succeeded) */
  result_id: string | null;
}
