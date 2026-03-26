import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { executeBatchJob } from "@/lib/batch/batch-executor";

/**
 * POST /api/extract/batch/[jobId]/retry
 * Retry failed documents in a batch job.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    // Verify job exists and belongs to user
    const { data: job, error: jobError } = await supabase
      .from("batch_jobs")
      .select("*")
      .eq("id", jobId)
      .eq("user_id", user.id)
      .single();

    if (jobError || !job) {
      return errors.notFound("Batch job not found");
    }

    if (
      job.status !== "partial" &&
      job.status !== "failed" &&
      job.status !== "cancelled"
    ) {
      return errors.badRequest(
        `Cannot retry job with status: ${job.status}. Only partial, failed, or cancelled jobs can be retried.`
      );
    }

    // Get failed documents
    const { data: failedDocs, error: docsError } = await supabase
      .from("batch_job_documents")
      .select("document_id")
      .eq("batch_job_id", jobId)
      .eq("status", "failed");

    if (docsError) {
      return errors.internal(
        "Failed to fetch failed documents",
        docsError.message
      );
    }

    if (!failedDocs || failedDocs.length === 0) {
      return errors.badRequest("No failed documents to retry");
    }

    const failedDocumentIds = failedDocs.map((d) => d.document_id);

    // Reset failed documents to queued
    await supabase
      .from("batch_job_documents")
      .update({
        status: "queued",
        error_message: null,
        processing_time_ms: null,
      })
      .eq("batch_job_id", jobId)
      .eq("status", "failed");

    // Reset job status and counters for retry
    const succeededCount =
      job.total_documents - failedDocumentIds.length;
    await supabase
      .from("batch_jobs")
      .update({
        status: "running",
        processed_documents: succeededCount,
        failed_documents: 0,
        completed_at: null,
        started_at: new Date().toISOString(),
      })
      .eq("id", jobId);

    // Start retry execution in the background
    executeBatchJob({
      jobId,
      schemaId: job.schema_id,
      documentIds: failedDocumentIds,
      userId: user.id,
      supabase,
    }).catch((err) => {
      console.error(`[Batch] Retry job ${jobId} execution error:`, err);
    });

    return NextResponse.json({
      data: {
        message: `Retrying ${failedDocumentIds.length} failed documents`,
        retrying_count: failedDocumentIds.length,
      },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
