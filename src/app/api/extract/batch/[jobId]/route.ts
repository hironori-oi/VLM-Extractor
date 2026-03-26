import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";

export const dynamic = "force-dynamic";

/**
 * GET /api/extract/batch/[jobId]
 * Get batch job status with per-document progress.
 */
export async function GET(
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

    // Fetch job
    const { data: job, error: jobError } = await supabase
      .from("batch_jobs")
      .select("*")
      .eq("id", jobId)
      .eq("user_id", user.id)
      .single();

    if (jobError || !job) {
      return errors.notFound("Batch job not found");
    }

    // Fetch documents with their status
    const { data: documents, error: docsError } = await supabase
      .from("batch_job_documents")
      .select("*, documents(id, file_name, file_size, page_count)")
      .eq("batch_job_id", jobId)
      .order("created_at", { ascending: true });

    if (docsError) {
      return errors.internal(
        "Failed to fetch job documents",
        docsError.message
      );
    }

    return NextResponse.json({
      data: {
        ...job,
        documents: documents ?? [],
      },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
