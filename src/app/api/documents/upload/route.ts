import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { validateBatchFiles } from "@/lib/validators/batch-upload";

const MAX_FILE_SIZE = 30 * 1024 * 1024; // 30MB

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const formData = await request.formData();

    // Support both single file ("file") and multiple files ("file" with multiple values)
    const files = formData.getAll("file") as File[];

    if (!files || files.length === 0) {
      return errors.badRequest("No file provided");
    }

    // Single file: preserve existing behavior
    if (files.length === 1) {
      const file = files[0];

      if (file.size > MAX_FILE_SIZE) {
        return errors.badRequest(
          `File size exceeds maximum of ${MAX_FILE_SIZE / 1024 / 1024}MB`
        );
      }

      if (file.type !== "application/pdf") {
        return errors.badRequest("Only PDF files are accepted");
      }

      const filePath = `${user.id}/${Date.now()}_${file.name}`;
      const { error: uploadError } = await supabase.storage
        .from("documents")
        .upload(filePath, file, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadError) {
        return errors.internal("Failed to upload file", uploadError.message);
      }

      const { data, error } = await supabase
        .from("documents")
        .insert({
          file_name: file.name,
          file_path: filePath,
          file_size: file.size,
          page_count: null,
          pdf_type: null,
          user_id: user.id,
        })
        .select()
        .single();

      if (error) {
        await supabase.storage.from("documents").remove([filePath]);
        return errors.internal(
          "Failed to save document metadata",
          error.message
        );
      }

      return NextResponse.json({ data }, { status: 201 });
    }

    // Multiple files: batch upload
    const { validFiles, validations, batchError } = validateBatchFiles(files);

    if (batchError) {
      return errors.badRequest(batchError);
    }

    const uploaded: { document_id: string; file_name: string }[] = [];
    const failed: { file_name: string; error: string }[] = [];

    // Add already-invalid files to failed list
    for (const v of validations) {
      if (!v.valid && v.error) {
        failed.push({ file_name: v.file.name, error: v.error });
      }
    }

    // Process valid files
    for (const file of validFiles) {
      try {
        const filePath = `${user.id}/${Date.now()}_${file.name}`;
        const { error: uploadError } = await supabase.storage
          .from("documents")
          .upload(filePath, file, {
            contentType: "application/pdf",
            upsert: false,
          });

        if (uploadError) {
          failed.push({ file_name: file.name, error: uploadError.message });
          continue;
        }

        const { data, error } = await supabase
          .from("documents")
          .insert({
            file_name: file.name,
            file_path: filePath,
            file_size: file.size,
            page_count: null,
            pdf_type: null,
            user_id: user.id,
          })
          .select()
          .single();

        if (error) {
          await supabase.storage.from("documents").remove([filePath]);
          failed.push({ file_name: file.name, error: error.message });
          continue;
        }

        uploaded.push({ document_id: data.id, file_name: file.name });
      } catch (err) {
        failed.push({
          file_name: file.name,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }

    return NextResponse.json({ uploaded, failed }, { status: 201 });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
