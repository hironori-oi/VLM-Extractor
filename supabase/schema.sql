-- ============================================================
-- PRJ-003: VLM Extractor - Database Schema
-- ============================================================
-- All tables include user_id for future multi-tenant support.
-- UNIQUE constraints are composite with user_id (PRJ-002 lesson).
-- RLS policies are included from the start (PRJ-002 lesson).
-- ============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- ============================================================
-- 1. Extraction Schemas
-- ============================================================

CREATE TABLE extraction_schemas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(name, user_id)
);

ALTER TABLE extraction_schemas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own schemas"
  ON extraction_schemas FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own schemas"
  ON extraction_schemas FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own schemas"
  ON extraction_schemas FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own schemas"
  ON extraction_schemas FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- 2. Master Datasets (before extraction_fields due to FK dependency)
-- ============================================================

CREATE TABLE master_datasets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(name, user_id)
);

ALTER TABLE master_datasets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own master datasets"
  ON master_datasets FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own master datasets"
  ON master_datasets FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own master datasets"
  ON master_datasets FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own master datasets"
  ON master_datasets FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- 3. Master Records
-- ============================================================

CREATE TABLE master_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  dataset_id UUID NOT NULL REFERENCES master_datasets(id) ON DELETE CASCADE,
  value TEXT NOT NULL,
  aliases JSONB,
  metadata JSONB,
  sort_order INT NOT NULL DEFAULT 0,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(dataset_id, value, user_id)
);

ALTER TABLE master_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own master records"
  ON master_records FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own master records"
  ON master_records FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own master records"
  ON master_records FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own master records"
  ON master_records FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- 4. Extraction Fields
-- ============================================================

CREATE TABLE extraction_fields (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  schema_id UUID NOT NULL REFERENCES extraction_schemas(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  display_name TEXT NOT NULL,
  data_type TEXT NOT NULL CHECK (data_type IN ('text', 'number', 'date', 'amount', 'phone', 'postal_code', 'email', 'choice')),
  is_required BOOLEAN NOT NULL DEFAULT false,
  group_type TEXT NOT NULL CHECK (group_type IN ('header', 'table')),
  validation_rules JSONB,
  description TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  master_matching_enabled BOOLEAN NOT NULL DEFAULT false,
  master_dataset_id UUID REFERENCES master_datasets(id) ON DELETE SET NULL,
  master_match_type TEXT NOT NULL DEFAULT 'exact' CHECK (master_match_type IN ('exact', 'prefix', 'suffix', 'partial', 'fuzzy')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(schema_id, field_key)
);

ALTER TABLE extraction_fields ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view fields of own schemas"
  ON extraction_fields FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM extraction_schemas
      WHERE extraction_schemas.id = extraction_fields.schema_id
      AND extraction_schemas.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create fields in own schemas"
  ON extraction_fields FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM extraction_schemas
      WHERE extraction_schemas.id = extraction_fields.schema_id
      AND extraction_schemas.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update fields in own schemas"
  ON extraction_fields FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM extraction_schemas
      WHERE extraction_schemas.id = extraction_fields.schema_id
      AND extraction_schemas.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete fields in own schemas"
  ON extraction_fields FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM extraction_schemas
      WHERE extraction_schemas.id = extraction_fields.schema_id
      AND extraction_schemas.user_id = auth.uid()
    )
  );

-- ============================================================
-- 5. Documents
-- ============================================================

CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INT,
  page_count INT,
  pdf_type TEXT CHECK (pdf_type IN ('text', 'image', 'mixed')),
  embedding VECTOR(512),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(file_path, user_id)
);

ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own documents"
  ON documents FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own documents"
  ON documents FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own documents"
  ON documents FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own documents"
  ON documents FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- 6. Batch Jobs
-- ============================================================

CREATE TABLE batch_jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  schema_id UUID NOT NULL REFERENCES extraction_schemas(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'succeeded', 'partial', 'failed', 'cancelled')),
  total_documents INT NOT NULL DEFAULT 0,
  processed_documents INT NOT NULL DEFAULT 0,
  failed_documents INT NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE batch_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own batch jobs"
  ON batch_jobs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own batch jobs"
  ON batch_jobs FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own batch jobs"
  ON batch_jobs FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own batch jobs"
  ON batch_jobs FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- 7. Batch Job Documents
-- ============================================================

CREATE TABLE batch_job_documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_job_id UUID NOT NULL REFERENCES batch_jobs(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'succeeded', 'failed')),
  error_message TEXT,
  processing_time_ms INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(batch_job_id, document_id)
);

ALTER TABLE batch_job_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own batch job documents"
  ON batch_job_documents FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM batch_jobs
      WHERE batch_jobs.id = batch_job_documents.batch_job_id
      AND batch_jobs.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create own batch job documents"
  ON batch_job_documents FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM batch_jobs
      WHERE batch_jobs.id = batch_job_documents.batch_job_id
      AND batch_jobs.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own batch job documents"
  ON batch_job_documents FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM batch_jobs
      WHERE batch_jobs.id = batch_job_documents.batch_job_id
      AND batch_jobs.user_id = auth.uid()
    )
  );

-- ============================================================
-- 8. Extraction Results
-- ============================================================

CREATE TABLE extraction_results (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  schema_id UUID NOT NULL REFERENCES extraction_schemas(id) ON DELETE CASCADE,
  batch_job_id UUID REFERENCES batch_jobs(id) ON DELETE SET NULL,
  page_number INT NOT NULL,
  model_used TEXT NOT NULL,
  stage TEXT NOT NULL CHECK (stage IN ('stage1', 'stage2', 'text_extraction')),
  extracted_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  corrected_data JSONB,
  confidence_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_confirmed BOOLEAN NOT NULL DEFAULT false,
  processing_time_ms INT,
  token_usage JSONB,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE extraction_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own extraction results"
  ON extraction_results FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own extraction results"
  ON extraction_results FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own extraction results"
  ON extraction_results FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own extraction results"
  ON extraction_results FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- 9. Correction Logs
-- ============================================================

CREATE TABLE correction_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  schema_id UUID NOT NULL REFERENCES extraction_schemas(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  raw_value TEXT,
  corrected_value TEXT,
  correction_type TEXT NOT NULL CHECK (correction_type IN ('wrong_value', 'missing', 'format_error', 'extra_field')),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE correction_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own correction logs"
  ON correction_logs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own correction logs"
  ON correction_logs FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- 10. Few-shot Examples
-- ============================================================

CREATE TABLE few_shot_examples (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  schema_id UUID NOT NULL REFERENCES extraction_schemas(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL DEFAULT 'other' CHECK (document_type IN ('invoice', 'delivery_note', 'quotation', 'purchase_order', 'receipt', 'other')),
  extraction_data JSONB NOT NULL,
  embedding VECTOR(512),
  is_active BOOLEAN NOT NULL DEFAULT true,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE few_shot_examples ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own few-shot examples"
  ON few_shot_examples FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own few-shot examples"
  ON few_shot_examples FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own few-shot examples"
  ON few_shot_examples FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own few-shot examples"
  ON few_shot_examples FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- 11. Prompt Templates
-- ============================================================

CREATE TABLE prompt_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  template_type TEXT NOT NULL CHECK (template_type IN ('system', 'extraction', 'cot')),
  content TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(name, user_id)
);

ALTER TABLE prompt_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own prompt templates"
  ON prompt_templates FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own prompt templates"
  ON prompt_templates FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own prompt templates"
  ON prompt_templates FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own prompt templates"
  ON prompt_templates FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- 12. AI Model Configs
-- ============================================================

CREATE TABLE ai_model_configs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider TEXT NOT NULL CHECK (provider IN ('openai', 'anthropic', 'google', 'ollama')),
  model_id TEXT NOT NULL,
  api_key_encrypted TEXT,
  base_url TEXT,
  role TEXT NOT NULL CHECK (role IN ('screening', 'precision', 'local')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  settings JSONB,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(provider, model_id, user_id)
);

ALTER TABLE ai_model_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own AI model configs"
  ON ai_model_configs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own AI model configs"
  ON ai_model_configs FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own AI model configs"
  ON ai_model_configs FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own AI model configs"
  ON ai_model_configs FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================
-- 13. API Usage Logs
-- ============================================================

CREATE TABLE api_usage_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  model_config_id UUID NOT NULL REFERENCES ai_model_configs(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  input_tokens INT NOT NULL DEFAULT 0,
  output_tokens INT NOT NULL DEFAULT 0,
  estimated_cost DECIMAL(10, 6) NOT NULL DEFAULT 0,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE api_usage_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own API usage logs"
  ON api_usage_logs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own API usage logs"
  ON api_usage_logs FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- Indexes
-- ============================================================

-- Schema lookups
CREATE INDEX idx_extraction_schemas_user_id ON extraction_schemas(user_id);
CREATE INDEX idx_extraction_fields_schema_id ON extraction_fields(schema_id);

-- Master data lookups
CREATE INDEX idx_master_datasets_user_id ON master_datasets(user_id);
CREATE INDEX idx_master_records_dataset_id ON master_records(dataset_id);
CREATE INDEX idx_master_records_value ON master_records(value);

-- Document lookups
CREATE INDEX idx_documents_user_id ON documents(user_id);

-- Batch job lookups
CREATE INDEX idx_batch_jobs_user_id ON batch_jobs(user_id);
CREATE INDEX idx_batch_jobs_status ON batch_jobs(status);
CREATE INDEX idx_batch_job_documents_batch_job_id ON batch_job_documents(batch_job_id);
CREATE INDEX idx_batch_job_documents_document_id ON batch_job_documents(document_id);

-- Result lookups
CREATE INDEX idx_extraction_results_user_id ON extraction_results(user_id);
CREATE INDEX idx_extraction_results_document_id ON extraction_results(document_id);
CREATE INDEX idx_extraction_results_schema_id ON extraction_results(schema_id);
CREATE INDEX idx_extraction_results_batch_job_id ON extraction_results(batch_job_id);
CREATE INDEX idx_extraction_results_is_confirmed ON extraction_results(is_confirmed);

-- Correction log lookups
CREATE INDEX idx_correction_logs_user_id ON correction_logs(user_id);
CREATE INDEX idx_correction_logs_document_id ON correction_logs(document_id);
CREATE INDEX idx_correction_logs_schema_id ON correction_logs(schema_id);

-- Few-shot lookups
CREATE INDEX idx_few_shot_examples_schema_id ON few_shot_examples(schema_id);
CREATE INDEX idx_few_shot_examples_user_id ON few_shot_examples(user_id);

-- Prompt template lookups
CREATE INDEX idx_prompt_templates_user_id ON prompt_templates(user_id);
CREATE INDEX idx_prompt_templates_type ON prompt_templates(template_type);

-- AI model config lookups
CREATE INDEX idx_ai_model_configs_user_id ON ai_model_configs(user_id);
CREATE INDEX idx_ai_model_configs_role ON ai_model_configs(role);

-- API usage lookups
CREATE INDEX idx_api_usage_logs_user_id ON api_usage_logs(user_id);
CREATE INDEX idx_api_usage_logs_created_at ON api_usage_logs(created_at);
CREATE INDEX idx_api_usage_logs_model_config_id ON api_usage_logs(model_config_id);

-- ============================================================
-- Updated_at trigger function
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at triggers
CREATE TRIGGER update_extraction_schemas_updated_at
  BEFORE UPDATE ON extraction_schemas
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_master_datasets_updated_at
  BEFORE UPDATE ON master_datasets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_extraction_results_updated_at
  BEFORE UPDATE ON extraction_results
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_prompt_templates_updated_at
  BEFORE UPDATE ON prompt_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- Supabase Storage Bucket (run in Supabase Dashboard or via API)
-- ============================================================
-- INSERT INTO storage.buckets (id, name, public)
-- VALUES ('documents', 'documents', false);
--
-- CREATE POLICY "Users can upload own documents"
--   ON storage.objects FOR INSERT
--   WITH CHECK (
--     bucket_id = 'documents'
--     AND auth.uid()::text = (storage.foldername(name))[1]
--   );
--
-- CREATE POLICY "Users can view own documents"
--   ON storage.objects FOR SELECT
--   USING (
--     bucket_id = 'documents'
--     AND auth.uid()::text = (storage.foldername(name))[1]
--   );
--
-- CREATE POLICY "Users can delete own documents"
--   ON storage.objects FOR DELETE
--   USING (
--     bucket_id = 'documents'
--     AND auth.uid()::text = (storage.foldername(name))[1]
--   );
