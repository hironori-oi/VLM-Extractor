// ============================================================
// PRJ-003: VLM Extractor Type Definitions
// ============================================================

// --- Extraction Schema ---

export type DataType =
  | "text"
  | "number"
  | "date"
  | "amount"
  | "phone"
  | "postal_code"
  | "email"
  | "choice";

export type GroupType = "header" | "table";

export type MasterMatchType =
  | "exact"
  | "prefix"
  | "suffix"
  | "partial"
  | "fuzzy";

export interface ExtractionSchema {
  id: string;
  name: string;
  description: string | null;
  user_id: string;
  created_at: string;
  updated_at: string;
}

export interface ExtractionField {
  id: string;
  schema_id: string;
  field_key: string;
  display_name: string;
  data_type: DataType;
  is_required: boolean;
  group_type: GroupType;
  validation_rules: ValidationRules | null;
  description: string | null;
  sort_order: number;
  master_matching_enabled: boolean;
  master_dataset_id: string | null;
  master_match_type: MasterMatchType;
  created_at: string;
}

export interface ValidationRules {
  pattern?: string;
  min?: number;
  max?: number;
  min_length?: number;
  max_length?: number;
  choices?: string[];
  custom_rule?: string;
}

// --- Master Data ---

export interface MasterDataset {
  id: string;
  name: string;
  description: string | null;
  user_id: string;
  created_at: string;
  updated_at: string;
}

export interface MasterRecord {
  id: string;
  dataset_id: string;
  value: string;
  aliases: string[] | null;
  metadata: Record<string, unknown> | null;
  sort_order: number;
  user_id: string;
  created_at: string;
}

// --- Documents ---

export type PdfType = "text" | "image" | "mixed";

export interface Document {
  id: string;
  file_name: string;
  file_path: string;
  file_size: number | null;
  page_count: number | null;
  pdf_type: PdfType | null;
  user_id: string;
  created_at: string;
}

// --- Batch Jobs ---

export type BatchJobStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "partial"
  | "failed"
  | "cancelled";

export type BatchDocumentStatus =
  | "queued"
  | "processing"
  | "succeeded"
  | "failed";

export interface BatchJob {
  id: string;
  schema_id: string;
  status: BatchJobStatus;
  total_documents: number;
  processed_documents: number;
  failed_documents: number;
  started_at: string | null;
  completed_at: string | null;
  user_id: string;
  created_at: string;
}

export interface BatchJobDocument {
  id: string;
  batch_job_id: string;
  document_id: string;
  status: BatchDocumentStatus;
  error_message: string | null;
  processing_time_ms: number | null;
  created_at: string;
}

// --- Extraction Results ---

export type ExtractionStage = "stage1" | "stage2" | "text_extraction";

export interface ExtractionResult {
  id: string;
  document_id: string;
  schema_id: string;
  batch_job_id: string | null;
  page_number: number;
  model_used: string;
  stage: ExtractionStage;
  extracted_data: Record<string, unknown>;
  corrected_data: Record<string, unknown> | null;
  confidence_scores: Record<string, number>;
  is_confirmed: boolean;
  processing_time_ms: number | null;
  token_usage: TokenUsage | null;
  user_id: string;
  created_at: string;
  updated_at: string;
}

export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
  model: string;
  cost: number;
}

// --- Correction Logs ---

export type CorrectionType =
  | "wrong_value"
  | "missing"
  | "format_error"
  | "extra_field";

export interface CorrectionLog {
  id: string;
  document_id: string;
  schema_id: string;
  field_key: string;
  raw_value: string | null;
  corrected_value: string | null;
  correction_type: CorrectionType;
  user_id: string;
  created_at: string;
}

// --- Few-shot Examples ---

export type DocumentType =
  | "invoice"
  | "delivery_note"
  | "quotation"
  | "purchase_order"
  | "receipt"
  | "other";

export interface FewShotExample {
  id: string;
  schema_id: string;
  document_id: string;
  document_type: DocumentType;
  extraction_data: Record<string, unknown>;
  is_active: boolean;
  user_id: string;
  created_at: string;
}

// --- Prompt Templates ---

export type TemplateType = "system" | "extraction" | "cot" | "s3_config";

export interface PromptTemplate {
  id: string;
  name: string;
  template_type: TemplateType;
  content: string;
  is_default: boolean;
  user_id: string;
  created_at: string;
  updated_at: string;
}

// --- AI Model Config ---

export type AiProvider = "openai" | "anthropic" | "google" | "ollama";
export type AiRole = "screening" | "precision" | "local";

export interface AiModelConfig {
  id: string;
  provider: AiProvider;
  model_id: string;
  api_key_encrypted: string | null;
  base_url: string | null;
  role: AiRole;
  is_active: boolean;
  settings: Record<string, unknown> | null;
  user_id: string;
  created_at: string;
}

// --- API Usage Logs ---

export interface ApiUsageLog {
  id: string;
  model_config_id: string;
  document_id: string;
  input_tokens: number;
  output_tokens: number;
  estimated_cost: number;
  user_id: string;
  created_at: string;
}
