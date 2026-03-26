import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";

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
      .from("documents")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return errors.notFound("Document not found");
      }
      return errors.internal("Failed to fetch document", error.message);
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

    // Get document to find file_path
    const { data: doc, error: fetchError } = await supabase
      .from("documents")
      .select("file_path")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (fetchError) {
      if (fetchError.code === "PGRST116") {
        return errors.notFound("Document not found");
      }
      return errors.internal("Failed to fetch document", fetchError.message);
    }

    // Delete from Storage
    if (doc.file_path) {
      await supabase.storage.from("documents").remove([doc.file_path]);
    }

    // Delete from DB
    const { error } = await supabase
      .from("documents")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      return errors.internal("Failed to delete document", error.message);
    }

    return NextResponse.json({ data: { success: true } });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
