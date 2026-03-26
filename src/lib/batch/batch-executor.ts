/**
 * Batch execution engine.
 * Orchestrates parallel document extraction with concurrency control,
 * error handling, rate limiting, and progress tracking.
 */

import { processWithConcurrency } from "./queue";
import { classifyBatchError } from "./error-handler";
import { calculateDocumentTimeout, withTimeout } from "./timeout-manager";
import { RateLimiter } from "./rate-limiter";
import {
  isCancelled,
  clearCancellation,
  determineBatchStatus,
} from "./batch-state-manager";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface BatchExecutorConfig {
  jobId: string;
  schemaId: string;
  documentIds: string[];
  userId: string;
  supabase: SupabaseClient;
  /** Maximum concurrency (default: 5) */
  concurrency?: number;
}

interface DocumentProcessResult {
  documentId: string;
  success: boolean;
  processingTimeMs: number;
  errorMessage?: string;
}

/**
 * Execute a batch extraction job.
 * This function is designed to run in the background after the API returns.
 * It updates batch_jobs and batch_job_documents in the DB as it progresses.
 */
export async function executeBatchJob(
  config: BatchExecutorConfig
): Promise<void> {
  const {
    jobId,
    schemaId,
    documentIds,
    userId,
    supabase,
    concurrency = 5,
  } = config;

  // Clear any previous cancellation
  clearCancellation(jobId);

  const rateLimiter = new RateLimiter({ initialConcurrency: concurrency });

  // Mark job as running
  await supabase
    .from("batch_jobs")
    .update({
      status: "running",
      started_at: new Date().toISOString(),
    })
    .eq("id", jobId);

  let processedCount = 0;
  let failedCount = 0;
  let succeededCount = 0;

  const result = await processWithConcurrency<string, DocumentProcessResult>(
    documentIds,
    async (documentId) => {
      return processDocument({
        jobId,
        documentId,
        schemaId,
        userId,
        supabase,
        rateLimiter,
      });
    },
    {
      concurrency,
      getConcurrency: () => rateLimiter.getConcurrency(),
      isCancelled: () => isCancelled(jobId),
      onTaskComplete: async (_index, settled) => {
        processedCount++;

        if (
          settled.status === "fulfilled" &&
          (settled as PromiseFulfilledResult<DocumentProcessResult>).value
            .success
        ) {
          succeededCount++;
        } else {
          failedCount++;
        }

        // Update job progress in DB
        try {
          await supabase
            .from("batch_jobs")
            .update({
              processed_documents: processedCount,
              failed_documents: failedCount,
            })
            .eq("id", jobId);
        } catch {
          // Progress update failure should not stop batch
        }
      },
    }
  );

  // Determine final status
  const wasCancelled = isCancelled(jobId);
  const finalStatus = determineBatchStatus(
    documentIds.length,
    result.succeeded,
    result.failed,
    wasCancelled
  );

  // Update job as completed
  await supabase
    .from("batch_jobs")
    .update({
      status: finalStatus,
      processed_documents: processedCount,
      failed_documents: failedCount,
      completed_at: new Date().toISOString(),
    })
    .eq("id", jobId);

  // Clean up cancellation flag
  clearCancellation(jobId);
}

/**
 * Process a single document within a batch job.
 */
async function processDocument(params: {
  jobId: string;
  documentId: string;
  schemaId: string;
  userId: string;
  supabase: SupabaseClient;
  rateLimiter: RateLimiter;
}): Promise<DocumentProcessResult> {
  const { jobId, documentId, schemaId, userId, supabase, rateLimiter } = params;
  const startTime = Date.now();

  // Mark document as processing
  await supabase
    .from("batch_job_documents")
    .update({ status: "processing" })
    .eq("batch_job_id", jobId)
    .eq("document_id", documentId);

  // Check for rate limit throttle delay
  const delay = rateLimiter.getThrottleDelay();
  if (delay > 0) {
    await new Promise((resolve) => setTimeout(resolve, delay));
  }

  try {
    // Fetch document info for timeout calculation
    const { data: doc } = await supabase
      .from("documents")
      .select("page_count")
      .eq("id", documentId)
      .single();

    const timeoutMs = calculateDocumentTimeout(doc?.page_count ?? null);

    // Execute extraction with timeout
    await withTimeout(
      () => executeExtraction(supabase, documentId, schemaId, jobId, userId),
      timeoutMs,
      `Document ${documentId}`
    );

    const processingTimeMs = Date.now() - startTime;

    // Mark document as succeeded
    await supabase
      .from("batch_job_documents")
      .update({
        status: "succeeded",
        processing_time_ms: processingTimeMs,
      })
      .eq("batch_job_id", jobId)
      .eq("document_id", documentId);

    rateLimiter.onSuccess();

    return {
      documentId,
      success: true,
      processingTimeMs,
    };
  } catch (error) {
    const processingTimeMs = Date.now() - startTime;
    const classified = classifyBatchError(error);

    // If rate limited, notify the rate limiter
    if (RateLimiter.isRateLimitError(error)) {
      rateLimiter.onRateLimit();
    }

    // Mark document as failed
    await supabase
      .from("batch_job_documents")
      .update({
        status: "failed",
        error_message: classified.message,
        processing_time_ms: processingTimeMs,
      })
      .eq("batch_job_id", jobId)
      .eq("document_id", documentId);

    return {
      documentId,
      success: false,
      processingTimeMs,
      errorMessage: classified.message,
    };
  }
}

/**
 * Execute the extraction pipeline for a single document.
 * Calls the same logic as POST /api/extract but internally.
 */
async function executeExtraction(
  supabase: SupabaseClient,
  documentId: string,
  schemaId: string,
  batchJobId: string,
  userId: string
): Promise<void> {
  // Fetch document
  const { data: document, error: docError } = await supabase
    .from("documents")
    .select("*")
    .eq("id", documentId)
    .eq("user_id", userId)
    .single();

  if (docError || !document) {
    throw new Error(`Document not found: ${documentId}`);
  }

  // Fetch schema and fields
  const { data: fields, error: fieldsError } = await supabase
    .from("extraction_fields")
    .select("*")
    .eq("schema_id", schemaId)
    .order("sort_order", { ascending: true });

  if (fieldsError || !fields || fields.length === 0) {
    throw new Error("No extraction fields defined for this schema");
  }

  // Fetch active AI model config
  const { data: modelConfig } = await supabase
    .from("ai_model_configs")
    .select("*")
    .eq("user_id", userId)
    .eq("is_active", true)
    .eq("role", "screening")
    .single();

  if (!modelConfig) {
    throw new Error("No active AI model configured");
  }

  // Download PDF
  const { data: fileData, error: storageError } = await supabase.storage
    .from("documents")
    .download(document.file_path);

  if (storageError || !fileData) {
    throw new Error("Failed to download PDF from storage");
  }

  const pdfBuffer = Buffer.from(await fileData.arrayBuffer());
  const startTime = Date.now();

  // Dynamic imports
  const { classifyPdf } = await import("@/lib/pdf/classifier");
  const { extractTextFromPdf } = await import("@/lib/pdf/text-extractor");
  const { preparePdfForVlm } = await import("@/lib/pdf/image-processor");
  const { extractFromPdf, extractFromText } = await import(
    "@/lib/ai/extractor"
  );
  const { postProcessExtractionResult, flattenExtractionOutput } = await import(
    "@/lib/extraction/pipeline"
  );

  // Classify PDF
  const classification = await classifyPdf(pdfBuffer);

  await supabase
    .from("documents")
    .update({
      pdf_type: classification.type,
      page_count: classification.pageCount,
    })
    .eq("id", documentId);

  // Extract based on PDF type
  let extractionResult;
  let stage: "text_extraction" | "stage1" = "stage1";

  if (classification.type === "text") {
    stage = "text_extraction";
    const textResult = await extractTextFromPdf(pdfBuffer);
    extractionResult = await extractFromText({
      pageTexts: textResult.pages,
      fields,
      modelConfig: {
        provider: modelConfig.provider,
        modelId: modelConfig.model_id,
        apiKey: modelConfig.api_key_encrypted ?? undefined,
        baseUrl: modelConfig.base_url ?? undefined,
      },
    });
  } else {
    stage = "stage1";
    const vlmData = await preparePdfForVlm(pdfBuffer);
    extractionResult = await extractFromPdf({
      pdfBase64: vlmData.base64,
      fields,
      modelConfig: {
        provider: modelConfig.provider,
        modelId: modelConfig.model_id,
        apiKey: modelConfig.api_key_encrypted ?? undefined,
        baseUrl: modelConfig.base_url ?? undefined,
      },
    });
  }

  // Post-process
  const flatData = flattenExtractionOutput(extractionResult.data);
  await postProcessExtractionResult({
    rawResult: flatData,
    fields,
    supabaseClient: supabase,
  });

  const processingTimeMs = Date.now() - startTime;

  // Build confidence scores
  const confidenceScores: Record<string, number> = {};
  for (const key of Object.keys(flatData)) {
    confidenceScores[key] = 0.8;
  }

  // Save result
  const { error: saveError } = await supabase
    .from("extraction_results")
    .insert({
      document_id: documentId,
      schema_id: schemaId,
      batch_job_id: batchJobId,
      page_number: 1,
      model_used: extractionResult.modelId,
      stage,
      extracted_data: extractionResult.data,
      confidence_scores: confidenceScores,
      is_confirmed: false,
      processing_time_ms: processingTimeMs,
      token_usage: {
        input_tokens: extractionResult.usage.inputTokens,
        output_tokens: extractionResult.usage.outputTokens,
        model: extractionResult.modelId,
        cost: 0,
      },
      user_id: userId,
    });

  if (saveError) {
    throw new Error(`Failed to save extraction result: ${saveError.message}`);
  }
}
