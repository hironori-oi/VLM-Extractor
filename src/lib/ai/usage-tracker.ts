/**
 * API usage tracking.
 * Records token usage and estimated cost to the api_usage_logs table.
 */

import type { SupabaseClient } from '@supabase/supabase-js';

/** Estimated cost per token by provider/model (USD per token) */
const COST_PER_INPUT_TOKEN: Record<string, number> = {
  'gpt-4o-mini': 0.00000015,       // $0.15/1M
  'gpt-4o': 0.0000025,             // $2.50/1M
  'claude-sonnet-4-6-20250514': 0.000003, // $3.00/1M
  'claude-sonnet-4-20250514': 0.000003,   // alias
  'claude-opus-4-20250514': 0.000015,
  'gemini-2.5-flash': 0.00000015,  // $0.15/1M
  'gemini-2.5-pro': 0.00000125,    // $1.25/1M
};

const COST_PER_OUTPUT_TOKEN: Record<string, number> = {
  'gpt-4o-mini': 0.0000006,        // $0.60/1M
  'gpt-4o': 0.00001,               // $10.00/1M
  'claude-sonnet-4-6-20250514': 0.000015, // $15.00/1M
  'claude-sonnet-4-20250514': 0.000015,   // alias
  'claude-opus-4-20250514': 0.000075,
  'gemini-2.5-flash': 0.0000006,   // $0.60/1M
  'gemini-2.5-pro': 0.00001,       // $10.00/1M
};

/**
 * Estimate cost for a given model and token usage.
 */
export function estimateCost(
  modelId: string,
  inputTokens: number,
  outputTokens: number
): number {
  const inputCost = (COST_PER_INPUT_TOKEN[modelId] ?? 0.000001) * inputTokens;
  const outputCost = (COST_PER_OUTPUT_TOKEN[modelId] ?? 0.000004) * outputTokens;
  return Math.round((inputCost + outputCost) * 1_000_000) / 1_000_000; // 6 decimal places
}

export interface UsageRecord {
  modelConfigId: string;
  documentId: string;
  inputTokens: number;
  outputTokens: number;
  modelId: string;
  userId: string;
}

/**
 * Record API usage to the api_usage_logs table.
 */
export async function recordUsage(
  supabaseClient: SupabaseClient,
  record: UsageRecord
): Promise<void> {
  const cost = estimateCost(record.modelId, record.inputTokens, record.outputTokens);

  const { error } = await supabaseClient.from('api_usage_logs').insert({
    model_config_id: record.modelConfigId,
    document_id: record.documentId,
    input_tokens: record.inputTokens,
    output_tokens: record.outputTokens,
    estimated_cost: cost,
    user_id: record.userId,
  });

  if (error) {
    // Log but don't throw - usage tracking should not block extraction
    console.error('[UsageTracker] Failed to record usage:', error.message);
  }
}

/**
 * Record usage for both Stage 1 and Stage 2 (cascade extraction).
 */
export async function recordCascadeUsage(
  supabaseClient: SupabaseClient,
  params: {
    modelConfigId: string;
    documentId: string;
    userId: string;
    stage1: { inputTokens: number; outputTokens: number; modelId: string };
    stage2: { inputTokens: number; outputTokens: number; modelId: string } | null;
  }
): Promise<void> {
  // Record Stage 1
  await recordUsage(supabaseClient, {
    modelConfigId: params.modelConfigId,
    documentId: params.documentId,
    inputTokens: params.stage1.inputTokens,
    outputTokens: params.stage1.outputTokens,
    modelId: params.stage1.modelId,
    userId: params.userId,
  });

  // Record Stage 2 (if executed)
  if (params.stage2) {
    await recordUsage(supabaseClient, {
      modelConfigId: params.modelConfigId,
      documentId: params.documentId,
      inputTokens: params.stage2.inputTokens,
      outputTokens: params.stage2.outputTokens,
      modelId: params.stage2.modelId,
      userId: params.userId,
    });
  }
}
