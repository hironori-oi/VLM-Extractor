import type { ExtractionField } from '@/types';
import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizeValue } from './normalizer';
import { validateField, type ValidationResult } from './validator';
import { matchAgainstMaster, type MatchResult } from './master-matcher';

export interface ProcessedFieldResult {
  value: string | null;
  confidence: number;
  normalized: boolean;
  validation: ValidationResult;
  masterMatch?: MatchResult;
}

export interface PostProcessResult {
  processedData: Record<string, ProcessedFieldResult>;
}

/**
 * Post-processing pipeline for extraction results.
 * For each field: normalize -> validate -> master match (if enabled).
 */
export async function postProcessExtractionResult(params: {
  rawResult: Record<string, { value: string | number | null; confidence: number }>;
  fields: ExtractionField[];
  supabaseClient: SupabaseClient;
}): Promise<PostProcessResult> {
  const { rawResult, fields, supabaseClient } = params;
  const processedData: Record<string, ProcessedFieldResult> = {};

  for (const field of fields) {
    const raw = rawResult[field.field_key];

    if (!raw || raw.value === null || raw.value === undefined) {
      processedData[field.field_key] = {
        value: null,
        confidence: raw?.confidence ?? 0,
        normalized: false,
        validation: { isValid: !field.is_required, errors: field.is_required ? ['Required field is missing'] : [] },
      };
      continue;
    }

    // Convert to string for processing
    const rawValue = String(raw.value);

    // Step 1: Normalize
    const normalizedValue = normalizeValue(rawValue, field.data_type);
    const wasNormalized = normalizedValue !== rawValue;

    // Step 2: Validate
    const validation = validateField(
      normalizedValue,
      field.data_type,
      field.validation_rules
    );

    // Step 3: Master matching (if enabled)
    let masterMatch: MatchResult | undefined;
    if (
      field.master_matching_enabled &&
      field.master_dataset_id
    ) {
      masterMatch = await matchAgainstMaster({
        value: normalizedValue,
        fieldKey: field.field_key,
        datasetId: field.master_dataset_id,
        matchType: field.master_match_type,
        supabaseClient,
      });
    }

    processedData[field.field_key] = {
      value: normalizedValue,
      confidence: raw.confidence,
      normalized: wasNormalized,
      validation,
      masterMatch,
    };
  }

  return { processedData };
}

/**
 * Flatten grouped extraction output (header + table) into a flat record.
 * Used for post-processing which expects a flat key-value map.
 */
export function flattenExtractionOutput(
  output: {
    header?: Record<string, { value: string | number | null; confidence: number }>;
    table?: Array<Record<string, { value: string | number | null; confidence: number }>>;
  },
  rowIndex?: number
): Record<string, { value: string | number | null; confidence: number }> {
  const flat: Record<string, { value: string | number | null; confidence: number }> = {};

  // Add header fields
  if (output.header) {
    for (const [key, val] of Object.entries(output.header)) {
      flat[key] = val;
    }
  }

  // Add table fields from a specific row (default: first row)
  if (output.table && output.table.length > 0) {
    const row = output.table[rowIndex ?? 0];
    if (row) {
      for (const [key, val] of Object.entries(row)) {
        flat[key] = val;
      }
    }
  }

  return flat;
}
