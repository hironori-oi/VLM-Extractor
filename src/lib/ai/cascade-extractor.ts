/**
 * Cascade Extractor: Stage 1 -> confidence check -> Stage 2 (if needed).
 *
 * Stage 1: Fast model for initial extraction.
 * Stage 2: High-accuracy model for low-confidence fields only.
 * VLM is used only for reading; normalization is done in post-processing (Phase 1 lesson).
 */

import { generateText, Output } from 'ai';
import { z } from 'zod';
import type { ExtractionField } from '@/types';
import type { CascadeMergedResult, Stage2Result } from '@/types/cascade';
import { getAiModel } from './provider';
import { CASCADE_SYSTEM_PROMPT, buildCascadePrompt } from './prompts/cascade';
import { parseCoTResponse } from './cot-parser';
import type { ExtractionOutput } from './extractor';

/**
 * Identify fields with confidence below the threshold.
 */
export function identifyLowConfidenceFields(
  flatData: Record<string, { value: string | number | null; confidence: number }>,
  fields: ExtractionField[],
  threshold: number
): string[] {
  const lowConfidenceKeys: string[] = [];

  for (const field of fields) {
    const entry = flatData[field.field_key];
    if (!entry) {
      // Missing field counts as low confidence
      lowConfidenceKeys.push(field.field_key);
      continue;
    }
    if (entry.confidence < threshold) {
      lowConfidenceKeys.push(field.field_key);
    }
  }

  return lowConfidenceKeys;
}

/**
 * Build a Zod schema for Stage 2 CoT output.
 * Schema: { thinking: string, result: { [field_key]: { value, confidence } } }
 */
function buildStage2Schema(lowConfidenceFieldKeys: string[], fields: ExtractionField[]) {
  const resultShape: Record<string, z.ZodType> = {};

  for (const key of lowConfidenceFieldKeys) {
    const field = fields.find((f) => f.field_key === key);
    if (!field) continue;

    // All values as string|number|null for simplicity; normalization is done later
    resultShape[key] = z.object({
      value: z.union([z.string(), z.number(), z.null()]),
      confidence: z.number().min(0).max(1),
    });
  }

  return z.object({
    thinking: z.string().describe('Step-by-step reasoning in Japanese'),
    result: z.object(resultShape),
  });
}

/**
 * Execute Stage 2 re-extraction for low-confidence fields.
 */
export async function executeStage2(params: {
  pdfBase64: string;
  stage1FlatData: Record<string, { value: string | number | null; confidence: number }>;
  lowConfidenceFieldKeys: string[];
  fields: ExtractionField[];
  modelConfig: {
    provider: string;
    modelId: string;
    apiKey?: string;
    baseUrl?: string;
  };
}): Promise<Stage2Result> {
  const { pdfBase64, stage1FlatData, lowConfidenceFieldKeys, fields, modelConfig } = params;

  const model = await getAiModel(
    modelConfig.provider as 'openai' | 'anthropic' | 'google' | 'ollama',
    modelConfig.modelId,
    modelConfig.apiKey,
    modelConfig.baseUrl
  );

  // Build low-confidence field descriptions for prompt
  const lowConfidenceFields = lowConfidenceFieldKeys.map((key) => {
    const field = fields.find((f) => f.field_key === key)!;
    const s1 = stage1FlatData[key];
    return {
      field_key: key,
      display_name: field.display_name,
      data_type: field.data_type,
      description: field.description,
      is_required: field.is_required,
      stage1Value: s1?.value ?? null,
      stage1Confidence: s1?.confidence ?? 0,
    };
  });

  const cascadePrompt = buildCascadePrompt({
    stage1Results: stage1FlatData,
    lowConfidenceFields,
  });

  const schema = buildStage2Schema(lowConfidenceFieldKeys, fields);

  const result = await generateText({
    model,
    system: CASCADE_SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'file',
            data: pdfBase64,
            mediaType: 'application/pdf',
          },
          {
            type: 'text',
            text: cascadePrompt,
          },
        ],
      },
    ],
    output: Output.object({ schema }),
  });

  const parsed = parseCoTResponse(result.output);

  return {
    reExtractedData: parsed.result,
    thinking: parsed.thinking,
    usage: {
      inputTokens: result.usage.inputTokens ?? 0,
      outputTokens: result.usage.outputTokens ?? 0,
    },
    modelId: result.response.modelId,
  };
}

/**
 * Merge Stage 1 and Stage 2 results.
 * High-confidence fields keep Stage 1 values; low-confidence fields use Stage 2.
 */
export function mergeStageResults(
  stage1FlatData: Record<string, { value: string | number | null; confidence: number }>,
  stage2Result: Stage2Result | null,
  lowConfidenceFieldKeys: string[],
  stage1ModelId: string,
  stage1Usage: { inputTokens: number; outputTokens: number }
): CascadeMergedResult {
  const mergedData: Record<string, { value: string | number | null; confidence: number }> = {};
  const fieldStages: Record<string, 'stage1' | 'stage2' | 'text_extraction'> = {};

  // Start with all Stage 1 data
  for (const [key, val] of Object.entries(stage1FlatData)) {
    mergedData[key] = { ...val };
    fieldStages[key] = 'stage1';
  }

  // Overwrite low-confidence fields with Stage 2 results (if available)
  if (stage2Result) {
    for (const key of lowConfidenceFieldKeys) {
      const s2Value = stage2Result.reExtractedData[key];
      if (s2Value) {
        mergedData[key] = { ...s2Value };
        fieldStages[key] = 'stage2';
      }
    }
  }

  return {
    mergedData,
    fieldStages,
    stage1Usage: {
      inputTokens: stage1Usage.inputTokens,
      outputTokens: stage1Usage.outputTokens,
      modelId: stage1ModelId,
    },
    stage2Usage: stage2Result
      ? {
          inputTokens: stage2Result.usage.inputTokens,
          outputTokens: stage2Result.usage.outputTokens,
          modelId: stage2Result.modelId,
        }
      : null,
    stage2Executed: stage2Result !== null,
    thinking: stage2Result?.thinking ?? null,
  };
}

/**
 * Run the full cascade extraction pipeline.
 * If all fields have confidence >= threshold, Stage 2 is skipped.
 */
export async function runCascadeExtraction(params: {
  pdfBase64: string;
  stage1Output: ExtractionOutput;
  stage1FlatData: Record<string, { value: string | number | null; confidence: number }>;
  stage1Usage: { inputTokens: number; outputTokens: number };
  stage1ModelId: string;
  fields: ExtractionField[];
  confidenceThreshold: number;
  stage2ModelConfig: {
    provider: string;
    modelId: string;
    apiKey?: string;
    baseUrl?: string;
  };
}): Promise<CascadeMergedResult> {
  const {
    pdfBase64,
    stage1FlatData,
    stage1Usage,
    stage1ModelId,
    fields,
    confidenceThreshold,
    stage2ModelConfig,
  } = params;

  // Identify low-confidence fields
  const lowConfidenceFieldKeys = identifyLowConfidenceFields(
    stage1FlatData,
    fields,
    confidenceThreshold
  );

  // If all fields are high confidence, skip Stage 2
  if (lowConfidenceFieldKeys.length === 0) {
    return mergeStageResults(
      stage1FlatData,
      null,
      [],
      stage1ModelId,
      stage1Usage
    );
  }

  // Execute Stage 2
  const stage2Result = await executeStage2({
    pdfBase64,
    stage1FlatData,
    lowConfidenceFieldKeys,
    fields,
    modelConfig: stage2ModelConfig,
  });

  // Merge results
  return mergeStageResults(
    stage1FlatData,
    stage2Result,
    lowConfidenceFieldKeys,
    stage1ModelId,
    stage1Usage
  );
}
