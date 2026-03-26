import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { updateExtractionSchemaSchema } from "@/lib/validators/schemas";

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

    const { data, error } = await supabase
      .from("extraction_schemas")
      .select("*, extraction_fields(*)")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return errors.notFound("Schema not found");
      }
      return errors.internal("Failed to fetch schema", error.message);
    }

    return NextResponse.json({ data });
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
    const parsed = updateExtractionSchemaSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError("Validation failed", parsed.error.flatten());
    }

    const { data, error } = await supabase
      .from("extraction_schemas")
      .update({ ...parsed.data, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return errors.notFound("Schema not found");
      }
      return errors.internal("Failed to update schema", error.message);
    }

    return NextResponse.json({ data });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}

export async function DELETE(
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

    const { error } = await supabase
      .from("extraction_schemas")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      return errors.internal("Failed to delete schema", error.message);
    }

    return NextResponse.json({ data: { success: true } });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
