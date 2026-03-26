import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { z } from "zod";
import { generateExcelWorkbook } from "@/lib/export/excel-generator";
import type { ExtractionResult, ExtractionField } from "@/types";

export const dynamic = "force-dynamic";

const excelExportSchema = z.object({
  result_ids: z.array(z.string().uuid()).min(1).optional(),
  batch_job_id: z.string().uuid().optional(),
  mode: z.enum(["single", "merged", "split"]).default("single"),
});

/**
 * POST /api/export/excel
 * Export extraction results as Excel file.
 * Supports single results, batch job results, or custom result IDs.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const body = await request.json();
    const parsed = excelExportSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError("Invalid request", parsed.error.issues);
    }

    const { result_ids, batch_job_id, mode } = parsed.data;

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
        .select("id, schema_id")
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

    // Get schema fields
    const schemaId = results[0].schema_id;
    const { data: fields, error: fieldsError } = await supabase
      .from("extraction_fields")
      .select("*")
      .eq("schema_id", schemaId)
      .order("sort_order", { ascending: true });

    if (fieldsError || !fields) {
      return errors.internal("Failed to fetch fields", fieldsError?.message);
    }

    // Fetch document names for batch export
    let documentNames: Record<string, string> = {};
    if (mode !== "single") {
      const docIds = [...new Set(results.map((r) => r.document_id))];
      const { data: docs } = await supabase
        .from("documents")
        .select("id, file_name")
        .in("id", docIds);

      if (docs) {
        documentNames = Object.fromEntries(
          docs.map((d) => [d.id, d.file_name])
        );
      }
    }

    // Generate Excel
    const buffer = generateExcelWorkbook(
      {
        fields: fields as ExtractionField[],
        results,
        useCorrectedData: true,
        documentNames,
      },
      mode
    );

    const fileName = batch_job_id
      ? `batch_export_${new Date().toISOString().slice(0, 10)}.xlsx`
      : `export_${new Date().toISOString().slice(0, 10)}.xlsx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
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
