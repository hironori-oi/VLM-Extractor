import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { errors, withErrorHandler } from '@/lib/api/error-handler';
import { extractRequestSchema } from '@/lib/validators/schemas';
import type { ExtractionField } from '@/types';

// Force dynamic - pdfjs-dist requires DOMMatrix which is not available during static build
export const dynamic = 'force-dynamic';

export const POST = withErrorHandler(async (request: Request) => {
  const supabase = await createClient();

  // Check auth
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return errors.unauthorized();

  // Validate request body
  const body = await request.json();
  const parsed = extractRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errors.validationError('Invalid request', parsed.error.issues);
  }

  const { document_id, schema_id, cascade_enabled } = parsed.data;
  const startTime = Date.now();

  // Fetch document
  const { data: document, error: docError } = await supabase
    .from('documents')
    .select('*')
    .eq('id', document_id)
    .eq('user_id', user.id)
    .single();

  if (docError || !document) {
    return errors.notFound('Document not found');
  }

  // Fetch schema and fields
  const { data: schema, error: schemaError } = await supabase
    .from('extraction_schemas')
    .select('*')
    .eq('id', schema_id)
    .eq('user_id', user.id)
    .single();

  if (schemaError || !schema) {
    return errors.notFound('Extraction schema not found');
  }

  const { data: fields, error: fieldsError } = await supabase
    .from('extraction_fields')
    .select('*')
    .eq('schema_id', schema_id)
    .order('sort_order', { ascending: true });

  if (fieldsError || !fields || fields.length === 0) {
    return errors.badRequest('No extraction fields defined for this schema');
  }

  // Fetch active AI model config (screening role = Stage 1)
  const { data: modelConfig, error: modelError } = await supabase
    .from('ai_model_configs')
    .select('*')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .eq('role', 'screening')
    .single();

  if (modelError || !modelConfig) {
    // Fallback: try any active model
    const { data: fallbackConfig, error: fallbackError } = await supabase
      .from('ai_model_configs')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .single();

    if (fallbackError || !fallbackConfig) {
      return errors.badRequest('No active AI model configured. Please configure an AI model in settings.');
    }

    // Use fallback as modelConfig
    Object.assign(modelConfig ?? {}, fallbackConfig);
    if (!modelConfig) {
      return errors.badRequest('No active AI model configured.');
    }
  }

  // Fetch Stage 2 model config (precision role) if cascade is enabled
  let stage2ModelConfig: typeof modelConfig | null = null;
  if (cascade_enabled) {
    const { data: precisionConfig } = await supabase
      .from('ai_model_configs')
      .select('*')
      .eq('user_id', user.id)
      .eq('role', 'precision')
      .eq('is_active', true)
      .single();

    stage2ModelConfig = precisionConfig;
  }

  // Download PDF from Supabase Storage
  const { data: fileData, error: storageError } = await supabase.storage
    .from('documents')
    .download(document.file_path);

  if (storageError || !fileData) {
    return errors.internal('Failed to download PDF from storage');
  }

  const pdfBuffer = Buffer.from(await fileData.arrayBuffer());

  // Dynamic imports to avoid build-time DOMMatrix errors from pdfjs-dist
  const { classifyPdf } = await import('@/lib/pdf/classifier');
  const { extractTextFromPdf } = await import('@/lib/pdf/text-extractor');
  const { preparePdfForVlm } = await import('@/lib/pdf/image-processor');
  const { extractFromPdf, extractFromText } = await import('@/lib/ai/extractor');
  const { postProcessExtractionResult, flattenExtractionOutput } = await import('@/lib/extraction/pipeline');

  // Classify PDF
  const classification = await classifyPdf(pdfBuffer);

  // Update document with classification info
  await supabase
    .from('documents')
    .update({
      pdf_type: classification.type,
      page_count: classification.pageCount,
    })
    .eq('id', document_id);

  // Extract data based on PDF type (Stage 1)
  let extractionResult;
  let stage: 'text_extraction' | 'stage1' = 'stage1';
  let pdfBase64ForCascade: string | null = null;

  if (classification.type === 'text') {
    // Text PDF: extract text first, then use LLM for structuring
    stage = 'text_extraction';
    const textResult = await extractTextFromPdf(pdfBuffer);
    extractionResult = await extractFromText({
      pageTexts: textResult.pages,
      fields: fields as ExtractionField[],
      modelConfig: {
        provider: modelConfig.provider,
        modelId: modelConfig.model_id,
        apiKey: modelConfig.api_key_encrypted ?? undefined,
        baseUrl: modelConfig.base_url ?? undefined,
      },
    });
  } else {
    // Image or mixed PDF: use VLM directly
    stage = 'stage1';
    const vlmData = await preparePdfForVlm(pdfBuffer);
    pdfBase64ForCascade = vlmData.base64;
    extractionResult = await extractFromPdf({
      pdfBase64: vlmData.base64,
      fields: fields as ExtractionField[],
      modelConfig: {
        provider: modelConfig.provider,
        modelId: modelConfig.model_id,
        apiKey: modelConfig.api_key_encrypted ?? undefined,
        baseUrl: modelConfig.base_url ?? undefined,
      },
    });
  }

  // Post-process Stage 1: normalize, validate, master match
  const flatData = flattenExtractionOutput(extractionResult.data);
  const postProcessed = await postProcessExtractionResult({
    rawResult: flatData,
    fields: fields as ExtractionField[],
    supabaseClient: supabase,
  });

  // === Cascade Extraction (Stage 2) ===
  let finalStage: 'text_extraction' | 'stage1' | 'stage2' = stage;
  let finalExtractedData: Record<string, unknown> = { ...extractionResult.data };
  let finalConfidenceScores: Record<string, number> = {};
  let stage2Thinking: string | null = null;
  let totalInputTokens = extractionResult.usage.inputTokens;
  let totalOutputTokens = extractionResult.usage.outputTokens;

  // Build initial confidence scores from post-processing
  for (const [key, field] of Object.entries(postProcessed.processedData)) {
    finalConfidenceScores[key] = field.confidence;
  }

  if (
    cascade_enabled &&
    stage2ModelConfig &&
    stage !== 'text_extraction' &&
    pdfBase64ForCascade
  ) {
    // Dynamic import cascade modules
    const { runCascadeExtraction } = await import('@/lib/ai/cascade-extractor');

    // Fetch confidence threshold from settings
    let confidenceThreshold = 0.8;
    const { data: thresholdSetting } = await supabase
      .from('prompt_templates')
      .select('content')
      .eq('user_id', user.id)
      .eq('template_type', 'cot')
      .eq('name', 'confidence_thresholds')
      .single();

    if (thresholdSetting?.content) {
      try {
        const parsed = JSON.parse(thresholdSetting.content);
        if (typeof parsed.stage2_trigger === 'number') {
          confidenceThreshold = parsed.stage2_trigger;
        }
      } catch {
        // Use default
      }
    }

    const cascadeResult = await runCascadeExtraction({
      pdfBase64: pdfBase64ForCascade,
      stage1Output: extractionResult.data,
      stage1FlatData: flatData,
      stage1Usage: extractionResult.usage,
      stage1ModelId: extractionResult.modelId,
      fields: fields as ExtractionField[],
      confidenceThreshold,
      stage2ModelConfig: {
        provider: stage2ModelConfig.provider,
        modelId: stage2ModelConfig.model_id,
        apiKey: stage2ModelConfig.api_key_encrypted ?? undefined,
        baseUrl: stage2ModelConfig.base_url ?? undefined,
      },
    });

    if (cascadeResult.stage2Executed) {
      finalStage = 'stage2';
      stage2Thinking = cascadeResult.thinking;

      // Re-process with merged data
      const mergedPostProcessed = await postProcessExtractionResult({
        rawResult: cascadeResult.mergedData,
        fields: fields as ExtractionField[],
        supabaseClient: supabase,
      });

      // Update confidence scores with merged results
      finalConfidenceScores = {};
      for (const [key, field] of Object.entries(mergedPostProcessed.processedData)) {
        finalConfidenceScores[key] = field.confidence;
      }

      // Build updated extracted data preserving structure
      const mergedExtractedData: Record<string, unknown> = {};
      if (extractionResult.data.header) {
        const updatedHeader: Record<string, unknown> = {};
        for (const [key, val] of Object.entries(extractionResult.data.header)) {
          const merged = cascadeResult.mergedData[key];
          updatedHeader[key] = merged ?? val;
        }
        mergedExtractedData.header = updatedHeader;
      }
      if (extractionResult.data.table) {
        mergedExtractedData.table = extractionResult.data.table;
      }
      finalExtractedData = mergedExtractedData;

      // Accumulate token usage
      if (cascadeResult.stage2Usage) {
        totalInputTokens += cascadeResult.stage2Usage.inputTokens;
        totalOutputTokens += cascadeResult.stage2Usage.outputTokens;
      }

      // Record usage to api_usage_logs
      try {
        const { recordCascadeUsage } = await import('@/lib/ai/usage-tracker');
        await recordCascadeUsage(supabase, {
          modelConfigId: modelConfig.id,
          documentId: document_id,
          userId: user.id,
          stage1: {
            inputTokens: extractionResult.usage.inputTokens,
            outputTokens: extractionResult.usage.outputTokens,
            modelId: extractionResult.modelId,
          },
          stage2: cascadeResult.stage2Usage,
        });
      } catch {
        // Usage tracking should not block extraction
      }
    }
  }

  const processingTimeMs = Date.now() - startTime;

  // Save result to database
  const { data: savedResult, error: saveError } = await supabase
    .from('extraction_results')
    .insert({
      document_id,
      schema_id,
      page_number: 1,
      model_used: extractionResult.modelId,
      stage: finalStage,
      extracted_data: finalExtractedData,
      confidence_scores: finalConfidenceScores,
      is_confirmed: false,
      processing_time_ms: processingTimeMs,
      token_usage: {
        input_tokens: totalInputTokens,
        output_tokens: totalOutputTokens,
        model: extractionResult.modelId,
        cost: 0,
      },
      user_id: user.id,
    })
    .select()
    .single();

  if (saveError) {
    return errors.internal('Failed to save extraction result', saveError.message);
  }

  return NextResponse.json({
    data: {
      result: savedResult,
      postProcessing: postProcessed.processedData,
      classification,
      cascade: cascade_enabled
        ? {
            stage2Executed: finalStage === 'stage2',
            thinking: stage2Thinking,
          }
        : null,
    },
  });
});
