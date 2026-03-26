import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { z } from "zod";

const reorderSchema = z.object({
  field_ids: z.array(z.string().uuid()),
});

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

    // Verify schema ownership
    const { error: schemaError } = await supabase
      .from("extraction_schemas")
      .select("id")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (schemaError) {
      return errors.notFound("Schema not found");
    }

    const body = await request.json();
    const parsed = reorderSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError("Validation failed", parsed.error.flatten());
    }

    const { field_ids } = parsed.data;

    // Update sort_order for each field
    const updates = field_ids.map((fieldId, index) =>
      supabase
        .from("extraction_fields")
        .update({ sort_order: index })
        .eq("id", fieldId)
        .eq("schema_id", id)
    );

    const results = await Promise.all(updates);
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      return errors.internal("Failed to reorder fields", failed.error.message);
    }

    return NextResponse.json({ data: { success: true } });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
