import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { exportCsvSchema } from "@/lib/validators/schemas";
import { generateCsv } from "@/lib/export/csv-generator";
import { encodeString } from "@/lib/export/encoding";
import type { ExtractionResult, ExtractionField } from "@/types";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const body = await request.json();
    const parsed = exportCsvSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError("Validation failed", parsed.error.flatten());
    }

    const { result_ids, batch_job_id, encoding } = parsed.data;

    if (!result_ids && !batch_job_id) {
      return errors.badRequest(
        "Either result_ids or batch_job_id must be provided"
      );
    }

    // Fetch results
    let results: ExtractionResult[];

    if (batch_job_id) {
      // Verify job belongs to user
      const { data: job, error: jobError } = await supabase
        .from("batch_jobs")
        .select("id")
        .eq("id", batch_job_id)
        .eq("user_id", user.id)
        .single();

      if (jobError || !job) {
        return errors.notFound("Batch job not found");
      }

      const { data, error } = await supabase
        .from("extraction_results")
        .select("*")
        .eq("batch_job_id", batch_job_id)
        .eq("user_id", user.id);

      if (error) {
        return errors.internal("Failed to fetch results", error.message);
      }

      results = (data ?? []) as ExtractionResult[];
    } else {
      const { data, error } = await supabase
        .from("extraction_results")
        .select("*")
        .in("id", result_ids!)
        .eq("user_id", user.id);

      if (error) {
        return errors.internal("Failed to fetch results", error.message);
      }

      results = (data ?? []) as ExtractionResult[];
    }

    if (results.length === 0) {
      return errors.notFound("No results found");
    }

    // Get the schema_id from the first result (all results should share a schema)
    const schemaId = results[0].schema_id;

    // Fetch fields for this schema
    const { data: fields, error: fieldsError } = await supabase
      .from("extraction_fields")
      .select("*")
      .eq("schema_id", schemaId)
      .order("sort_order", { ascending: true });

    if (fieldsError || !fields) {
      return errors.internal("Failed to fetch fields", fieldsError?.message);
    }

    // Generate CSV
    const csvContent = generateCsv({
      fields: fields as ExtractionField[],
      results: results as ExtractionResult[],
      useCorrectedData: true,
    });

    // Encode
    const encoded = encodeString(csvContent, encoding);

    const fileName = batch_job_id
      ? `batch_export_${new Date().toISOString().slice(0, 10)}.csv`
      : `export_${new Date().toISOString().slice(0, 10)}.csv`;

    return new NextResponse(Buffer.from(encoded), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
