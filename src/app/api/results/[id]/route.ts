import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { updateResultSchema } from "@/lib/validators/schemas";
import { buildCorrectionLogs } from "@/lib/feedback/correction-logger";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    // Fetch result with document and schema info
    const { data: result, error } = await supabase
      .from("extraction_results")
      .select("*, documents(id, file_name, file_path), extraction_schemas(id, name)")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return errors.notFound("Result not found");
      }
      return errors.internal("Failed to fetch result", error.message);
    }

    // Fetch fields separately using schema_id
    const { data: fields } = await supabase
      .from("extraction_fields")
      .select("*")
      .eq("schema_id", result.schema_id)
      .order("sort_order", { ascending: true });

    // Generate signed URL for PDF preview
    let pdfPreviewUrl: string | null = null;
    if (result.documents?.file_path) {
      const { data: signedData } = await supabase.storage
        .from("documents")
        .createSignedUrl(result.documents.file_path, 3600); // 1 hour
      pdfPreviewUrl = signedData?.signedUrl ?? null;
    }

    return NextResponse.json({
      data: {
        ...result,
        document: result.documents
          ? { ...result.documents, preview_url: pdfPreviewUrl }
          : null,
        schema: result.extraction_schemas,
        fields: fields ?? [],
      },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const body = await request.json();
    const parsed = updateResultSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError(
        "Validation failed",
        parsed.error.flatten()
      );
    }

    const { data: existing, error: fetchError } = await supabase
      .from("extraction_results")
      .select("extracted_data, corrected_data, document_id, schema_id")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (fetchError) {
      if (fetchError.code === "PGRST116") {
        return errors.notFound("Result not found");
      }
      return errors.internal("Failed to fetch result", fetchError.message);
    }

    const previousData =
      (existing.corrected_data as Record<string, unknown>) ??
      (existing.extracted_data as Record<string, unknown>);
    const newData = parsed.data.corrected_data;

    const correctionLogs = buildCorrectionLogs({
      documentId: existing.document_id as string,
      schemaId: existing.schema_id as string,
      userId: user.id,
      previousData,
      newData,
    });

    const { data, error } = await supabase
      .from("extraction_results")
      .update({
        corrected_data: newData,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return errors.notFound("Result not found");
      }
      return errors.internal("Failed to update result", error.message);
    }

    if (correctionLogs.length > 0) {
      const { error: logError } = await supabase
        .from("correction_logs")
        .insert(correctionLogs);
      if (logError) {
        console.error("[correction_logs] Failed to insert:", logError.message);
      }
    }

    return NextResponse.json({ data });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
