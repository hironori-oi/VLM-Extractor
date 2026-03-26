import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { createMasterRecordSchema } from "@/lib/validators/schemas";

export async function GET(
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

    const url = new URL(request.url);
    const limit = Math.min(
      parseInt(url.searchParams.get("limit") ?? "50", 10),
      200
    );
    const offset = parseInt(url.searchParams.get("offset") ?? "0", 10);

    const { data, error, count } = await supabase
      .from("master_records")
      .select("*", { count: "exact" })
      .eq("dataset_id", id)
      .order("sort_order", { ascending: true })
      .range(offset, offset + limit - 1);

    if (error) {
      return errors.internal("Failed to fetch records", error.message);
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

export async function POST(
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
    const parsed = createMasterRecordSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError("Validation failed", parsed.error.flatten());
    }

    const { data, error } = await supabase
      .from("master_records")
      .insert({
        ...parsed.data,
        dataset_id: id,
        user_id: user.id,
      })
      .select()
      .single();

    if (error) {
      return errors.internal("Failed to create record", error.message);
    }

    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
