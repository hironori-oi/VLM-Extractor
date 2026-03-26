import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { z } from "zod";

const bulkConfirmSchema = z.object({
  result_ids: z.array(z.string().uuid()).min(1, "At least one result ID is required"),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const body = await request.json();
    const parsed = bulkConfirmSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError(
        "Validation failed",
        parsed.error.flatten()
      );
    }

    const { result_ids } = parsed.data;

    // Verify ownership of all results
    const { data: owned, error: fetchError } = await supabase
      .from("extraction_results")
      .select("id")
      .in("id", result_ids)
      .eq("user_id", user.id);

    if (fetchError) {
      return errors.internal("Failed to verify results", fetchError.message);
    }

    if (!owned || owned.length !== result_ids.length) {
      const ownedIds = new Set(owned?.map((r) => r.id) ?? []);
      const missingIds = result_ids.filter((id) => !ownedIds.has(id));
      return errors.notFound(
        `Results not found or not owned: ${missingIds.join(", ")}`
      );
    }

    // Bulk update
    const { data, error } = await supabase
      .from("extraction_results")
      .update({
        is_confirmed: true,
        updated_at: new Date().toISOString(),
      })
      .in("id", result_ids)
      .eq("user_id", user.id)
      .select();

    if (error) {
      return errors.internal("Failed to confirm results", error.message);
    }

    return NextResponse.json({
      data: {
        confirmed_count: data?.length ?? 0,
        result_ids: data?.map((r) => r.id) ?? [],
      },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
