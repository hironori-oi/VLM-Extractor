import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { updateMasterRecordSchema } from "@/lib/validators/schemas";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string; recordId: string }> }
) {
  try {
    const { id, recordId } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    // Verify dataset ownership
    const { error: datasetError } = await supabase
      .from("master_datasets")
      .select("id")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (datasetError) {
      return errors.notFound("Master dataset not found");
    }

    const body = await request.json();
    const parsed = updateMasterRecordSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError("Validation failed", parsed.error.flatten());
    }

    const { data, error } = await supabase
      .from("master_records")
      .update(parsed.data)
      .eq("id", recordId)
      .eq("dataset_id", id)
      .select()
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return errors.notFound("Record not found");
      }
      return errors.internal("Failed to update record", error.message);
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
  { params }: { params: Promise<{ id: string; recordId: string }> }
) {
  try {
    const { id, recordId } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    // Verify dataset ownership
    const { error: datasetError } = await supabase
      .from("master_datasets")
      .select("id")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (datasetError) {
      return errors.notFound("Master dataset not found");
    }

    const { error } = await supabase
      .from("master_records")
      .delete()
      .eq("id", recordId)
      .eq("dataset_id", id);

    if (error) {
      return errors.internal("Failed to delete record", error.message);
    }

    return NextResponse.json({ data: { success: true } });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
