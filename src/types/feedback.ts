// ============================================================
// PRJ-003 Phase 2: Feedback & Few-shot Type Definitions
// ============================================================

import type { DocumentType, CorrectionType } from './index';

/**
 * A few-shot example with document context for prompt injection.
 */
export interface FewShotExampleWithContext {
  /** Example ID */
  id: string;
  /** Document type (invoice, delivery_note, etc.) */
  document_type: DocumentType;
  /** Schema ID this example belongs to */
  schema_id: string;
  /** The extraction data (input -> output mapping) */
  extraction_data: Record<string, unknown>;
  /** Similarity score to current document (0.0 - 1.0) */
  similarity_score: number;
}

/**
 * A similar document found via few-shot search.
 */
export interface SimilarDocument {
  /** Document ID */
  document_id: string;
  /** File name */
  file_name: string;
  /** Document type */
  document_type: DocumentType;
  /** Schema ID */
  schema_id: string;
  /** Similarity score */
  similarity_score: number;
  /** Few-shot example ID (if the document has a registered example) */
  few_shot_id: string | null;
}

/**
 * Correction statistics for feedback analysis.
 */
export interface CorrectionStats {
  /** Total number of corrections */
  total_corrections: number;
  /** Corrections by type */
  by_type: Record<CorrectionType, number>;
  /** Most frequently corrected fields (top 10) */
  top_fields: Array<{
    field_key: string;
    count: number;
    most_common_type: CorrectionType;
  }>;
  /** Average corrections per document */
  avg_per_document: number;
}

/**
 * Request to add a few-shot example.
 */
export interface AddFewShotRequest {
  /** Schema ID */
  schema_id: string;
  /** Document ID to base the example on */
  document_id: string;
  /** Document type */
  document_type: DocumentType;
  /** The corrected extraction data to use as the example */
  extraction_data: Record<string, unknown>;
}
