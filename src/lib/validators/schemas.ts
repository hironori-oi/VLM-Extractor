import { z } from "zod";

// --- Extraction Schema ---

export const createExtractionSchemaSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500).optional(),
});

export const updateExtractionSchemaSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
});

// --- Extraction Field ---

export const dataTypeSchema = z.enum([
  "text",
  "number",
  "date",
  "amount",
  "phone",
  "postal_code",
  "email",
  "choice",
]);

export const groupTypeSchema = z.enum(["header", "table"]);

export const masterMatchTypeSchema = z.enum([
  "exact",
  "prefix",
  "suffix",
  "partial",
  "fuzzy",
]);

export const validationRulesSchema = z
  .object({
    pattern: z.string().optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    min_length: z.number().int().min(0).optional(),
    max_length: z.number().int().min(1).optional(),
    choices: z.array(z.string()).optional(),
    custom_rule: z.string().optional(),
  })
  .optional();

export const createExtractionFieldSchema = z.object({
  field_key: z
    .string()
    .min(1)
    .max(50)
    .regex(
      /^[a-zA-Z_][a-zA-Z0-9_]*$/,
      "Field key must start with a letter or underscore and contain only alphanumeric characters and underscores"
    ),
  display_name: z.string().min(1).max(100),
  data_type: dataTypeSchema,
  is_required: z.boolean().default(false),
  group_type: groupTypeSchema,
  validation_rules: validationRulesSchema,
  description: z.string().max(500).optional(),
  sort_order: z.number().int().min(0).default(0),
  master_matching_enabled: z.boolean().default(false),
  master_dataset_id: z.string().uuid().optional().nullable(),
  master_match_type: masterMatchTypeSchema.default("exact"),
});

export const updateExtractionFieldSchema = createExtractionFieldSchema.partial();

// --- Master Dataset ---

export const createMasterDatasetSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
});

export const updateMasterDatasetSchema = createMasterDatasetSchema.partial();

// --- Master Record ---

export const createMasterRecordSchema = z.object({
  value: z.string().min(1).max(500),
  aliases: z.array(z.string()).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
  sort_order: z.number().int().min(0).default(0),
});

export const updateMasterRecordSchema = createMasterRecordSchema.partial();

// --- Document Upload ---

export const documentUploadSchema = z.object({
  file_name: z.string().min(1),
  file_size: z.number().int().min(1).max(30 * 1024 * 1024), // 30MB max
});

// --- Extraction ---

export const extractRequestSchema = z.object({
  document_id: z.string().uuid(),
  schema_id: z.string().uuid(),
  cascade_enabled: z.boolean().optional().default(false),
});

export const batchExtractRequestSchema = z.object({
  document_ids: z.array(z.string().uuid()).min(1).max(50),
  schema_id: z.string().uuid(),
});

// --- Result Update ---

export const updateResultSchema = z.object({
  corrected_data: z.record(z.string(), z.unknown()),
});

// --- Export ---

export const exportCsvSchema = z.object({
  result_ids: z.array(z.string().uuid()).min(1).optional(),
  batch_job_id: z.string().uuid().optional(),
  encoding: z.enum(["utf-8-bom", "utf-8", "shift-jis"]).default("utf-8-bom"),
});

export const exportExcelSchema = z.object({
  result_ids: z.array(z.string().uuid()).min(1),
});

// --- AI Model Config ---

export const aiProviderSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "ollama",
]);

export const aiRoleSchema = z.enum(["screening", "precision", "local"]);

export const aiModelConfigSchema = z.object({
  provider: aiProviderSchema,
  model_id: z.string().min(1),
  api_key: z.string().optional(),
  base_url: z.string().url().optional(),
  role: aiRoleSchema,
  is_active: z.boolean().default(true),
  settings: z
    .object({
      temperature: z.number().min(0).max(2).optional(),
      max_tokens: z.number().int().min(1).optional(),
    })
    .optional(),
});
