import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { updateResultSchema } from "@/lib/validators/schemas";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const url = new URL(request.url);
    const status = url.searchParams.get("status"); // confirmed | unconfirmed | all
    const schemaId = url.searchParams.get("schema_id");
    const limit = Math.min(
      parseInt(url.searchParams.get("limit") ?? "50", 10),
      200
    );
    const offset = parseInt(url.searchParams.get("offset") ?? "0", 10);

    let query = supabase
      .from("extraction_results")
      .select("*, documents(file_name), extraction_schemas(name)", {
        count: "exact",
      })
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (status === "confirmed") {
      query = query.eq("is_confirmed", true);
    } else if (status === "unconfirmed") {
      query = query.eq("is_confirmed", false);
    }

    if (schemaId) {
      query = query.eq("schema_id", schemaId);
    }

    const { data, error, count } = await query;

    if (error) {
      return errors.internal("Failed to fetch results", error.message);
    }

    return NextResponse.json({
      data,
      pagination: { total: count ?? 0, limit, offset },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (!id) return errors.badRequest("Result ID is required");

    const body = await request.json();
    const parsed = updateResultSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError("Validation failed", parsed.error.flatten());
    }

    const { data, error } = await supabase
      .from("extraction_results")
      .update({
        corrected_data: parsed.data.corrected_data,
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

    return NextResponse.json({ data });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
