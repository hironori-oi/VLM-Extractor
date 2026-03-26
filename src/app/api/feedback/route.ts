import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const url = new URL(request.url);
    const schemaId = url.searchParams.get("schema_id");
    const limit = parseInt(url.searchParams.get("limit") ?? "50", 10);

    let query = supabase
      .from("correction_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (schemaId) {
      query = query.eq("schema_id", schemaId);
    }

    const { data, error } = await query;

    if (error) {
      return errors.internal("Failed to fetch correction logs", error.message);
    }

    return NextResponse.json({ data: data ?? [] });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
