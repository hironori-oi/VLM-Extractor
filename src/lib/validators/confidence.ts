import { z } from 'zod';

/**
 * Zod schema for confidence threshold settings.
 */
export const confidenceThresholdSchema = z.object({
  /** Threshold for triggering Stage 2 (0.0 - 1.0) */
  stage2_trigger: z
    .number()
    .min(0, '0以上の値を指定してください')
    .max(1, '1以下の値を指定してください')
    .default(0.8),
  /** Threshold for manual review flag (0.0 - 1.0) */
  manual_review: z
    .number()
    .min(0, '0以上の値を指定してください')
    .max(1, '1以下の値を指定してください')
    .default(0.7),
  /** Threshold for auto-confirm (0.0 - 1.0) */
  auto_confirm: z
    .number()
    .min(0, '0以上の値を指定してください')
    .max(1, '1以下の値を指定してください')
    .default(0.95),
});

/**
 * Zod schema for cascade config settings.
 */
export const cascadeConfigSchema = z.object({
  enabled: z.boolean().default(false),
  confidence_threshold: z
    .number()
    .min(0)
    .max(1)
    .default(0.8),
  stage1: z.object({
    provider: z.enum(['openai', 'anthropic', 'google', 'ollama']),
    model_id: z.string().min(1),
  }),
  stage2: z.object({
    provider: z.enum(['openai', 'anthropic', 'google', 'ollama']),
    model_id: z.string().min(1),
  }),
});
