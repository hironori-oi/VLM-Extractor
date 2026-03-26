// ============================================================
// PRJ-003 Phase 2: Cascade Extraction Type Definitions
// ============================================================

import type { ExtractionStage, AiProvider } from './index';

/**
 * Configuration for cascade (two-stage) extraction.
 */
export interface CascadeConfig {
  /** Whether cascade extraction is enabled */
  enabled: boolean;
  /** Confidence threshold below which Stage 2 is triggered (default: 0.8) */
  confidence_threshold: number;
  /** Stage 1 model settings (screening / fast model) */
  stage1: {
    provider: AiProvider;
    model_id: string;
  };
  /** Stage 2 model settings (precision / high-accuracy model) */
  stage2: {
    provider: AiProvider;
    model_id: string;
  };
}

/**
 * Request parameters for Stage 2 re-extraction.
 */
export interface Stage2Request {
  /** Original PDF as base64 */
  pdfBase64: string;
  /** Stage 1 extraction result (full output) */
  stage1Result: Record<string, { value: string | number | null; confidence: number }>;
  /** Field keys that need re-extraction (confidence < threshold) */
  lowConfidenceFields: string[];
  /** All field definitions */
  fields: Array<{
    field_key: string;
    display_name: string;
    data_type: string;
    group_type: string;
    description: string | null;
    is_required: boolean;
  }>;
  /** Stage 2 model config */
  modelConfig: {
    provider: string;
    modelId: string;
    apiKey?: string;
    baseUrl?: string;
  };
}

/**
 * Result from Stage 2 re-extraction.
 */
export interface Stage2Result {
  /** Re-extracted values for low-confidence fields only */
  reExtractedData: Record<string, { value: string | number | null; confidence: number }>;
  /** CoT thinking process (for logging/debugging) */
  thinking: string;
  /** Token usage for Stage 2 */
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
  /** Model ID used for Stage 2 */
  modelId: string;
}

/**
 * Merged result after cascade extraction (Stage 1 + Stage 2).
 */
export interface CascadeMergedResult {
  /** Final merged data (Stage 1 high-confidence + Stage 2 re-extracted) */
  mergedData: Record<string, { value: string | number | null; confidence: number }>;
  /** Which stage each field was extracted from */
  fieldStages: Record<string, ExtractionStage>;
  /** Stage 1 usage */
  stage1Usage: { inputTokens: number; outputTokens: number; modelId: string };
  /** Stage 2 usage (null if Stage 2 was skipped) */
  stage2Usage: { inputTokens: number; outputTokens: number; modelId: string } | null;
  /** Whether Stage 2 was executed */
  stage2Executed: boolean;
  /** CoT thinking from Stage 2 (null if skipped) */
  thinking: string | null;
}

/**
 * Confidence threshold settings (user-configurable).
 */
export interface ConfidenceThreshold {
  /** Threshold for triggering Stage 2 (0.0 - 1.0) */
  stage2_trigger: number;
  /** Threshold for manual review flag (0.0 - 1.0) */
  manual_review: number;
  /** Threshold for auto-confirm (0.0 - 1.0) */
  auto_confirm: number;
}

/**
 * Default confidence thresholds.
 */
export const DEFAULT_CONFIDENCE_THRESHOLDS: ConfidenceThreshold = {
  stage2_trigger: 0.8,
  manual_review: 0.7,
  auto_confirm: 0.95,
};

/**
 * Default cascade config.
 */
export const DEFAULT_CASCADE_CONFIG: CascadeConfig = {
  enabled: false,
  confidence_threshold: 0.8,
  stage1: {
    provider: 'openai',
    model_id: 'gpt-4o-mini',
  },
  stage2: {
    provider: 'openai',
    model_id: 'gpt-4o',
  },
};
