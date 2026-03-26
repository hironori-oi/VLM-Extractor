import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { requestCancellation } from "@/lib/batch/batch-state-manager";

/**
 * POST /api/extract/batch/[jobId]/cancel
 * Cancel a running batch job.
 * Currently processing documents will finish; queued ones will be skipped.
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
      .select("id, status")
      .eq("id", jobId)
      .eq("user_id", user.id)
      .single();

    if (jobError || !job) {
      return errors.notFound("Batch job not found");
    }

    if (job.status !== "running" && job.status !== "queued") {
      return errors.badRequest(
        `Cannot cancel job with status: ${job.status}`
      );
    }

    // Set cancellation flag (in-memory; executor checks this)
    requestCancellation(jobId);

    // Also update queued documents to failed
    await supabase
      .from("batch_job_documents")
      .update({
        status: "failed",
        error_message: "Cancelled by user",
      })
      .eq("batch_job_id", jobId)
      .eq("status", "queued");

    return NextResponse.json({
      data: { message: "Cancellation requested" },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
