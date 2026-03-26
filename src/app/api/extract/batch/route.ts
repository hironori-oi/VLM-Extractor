import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { batchExtractRequestSchema } from "@/lib/validators/schemas";
import { executeBatchJob } from "@/lib/batch/batch-executor";

export const dynamic = "force-dynamic";

/**
 * POST /api/extract/batch
 * Create and start a batch extraction job.
 * Returns immediately; processing happens in the background.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const body = await request.json();
    const parsed = batchExtractRequestSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError("Invalid request", parsed.error.issues);
    }

    const { document_ids, schema_id } = parsed.data;

    // Verify schema exists and belongs to user
    const { data: schema, error: schemaError } = await supabase
      .from("extraction_schemas")
      .select("id")
      .eq("id", schema_id)
      .eq("user_id", user.id)
      .single();

    if (schemaError || !schema) {
      return errors.notFound("Extraction schema not found");
    }

    // Verify all documents exist and belong to user
    const { data: documents, error: docsError } = await supabase
      .from("documents")
      .select("id")
      .in("id", document_ids)
      .eq("user_id", user.id);

    if (docsError) {
      return errors.internal("Failed to verify documents", docsError.message);
    }

    const foundIds = new Set(documents?.map((d) => d.id) ?? []);
    const missingIds = document_ids.filter((id) => !foundIds.has(id));
    if (missingIds.length > 0) {
      return errors.badRequest(`Documents not found: ${missingIds.join(", ")}`);
    }

    // Create batch job
    const { data: job, error: jobError } = await supabase
      .from("batch_jobs")
      .insert({
        schema_id,
        status: "queued",
        total_documents: document_ids.length,
        processed_documents: 0,
        failed_documents: 0,
        user_id: user.id,
      })
      .select()
      .single();

    if (jobError || !job) {
      return errors.internal("Failed to create batch job", jobError?.message);
    }

    // Create batch_job_documents records
    const batchDocs = document_ids.map((docId) => ({
      batch_job_id: job.id,
      document_id: docId,
      status: "queued" as const,
    }));

    const { error: batchDocsError } = await supabase
      .from("batch_job_documents")
      .insert(batchDocs);

    if (batchDocsError) {
      // Clean up the job
      await supabase.from("batch_jobs").delete().eq("id", job.id);
      return errors.internal(
        "Failed to create batch job documents",
        batchDocsError.message
      );
    }

    // Start execution in the background (fire-and-forget)
    // The job will update its own status as it progresses
    executeBatchJob({
      jobId: job.id,
      schemaId: schema_id,
      documentIds: document_ids,
      userId: user.id,
      supabase,
    }).catch((err) => {
      console.error(`[Batch] Job ${job.id} execution error:`, err);
    });

    return NextResponse.json({ data: job }, { status: 201 });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}

/**
 * GET /api/extract/batch
 * List all batch jobs for the current user.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const { data: jobs, error } = await supabase
      .from("batch_jobs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      return errors.internal("Failed to fetch batch jobs", error.message);
    }

    return NextResponse.json({ data: jobs ?? [] });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
