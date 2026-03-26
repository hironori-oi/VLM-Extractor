import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { z } from "zod";

const createFewShotSchema = z.object({
  schema_id: z.string().uuid(),
  document_id: z.string().uuid(),
  document_type: z.enum([
    "invoice",
    "delivery_note",
    "quotation",
    "purchase_order",
    "receipt",
    "other",
  ]),
  extraction_data: z.record(z.string(), z.unknown()),
  is_active: z.boolean().default(true),
});

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const url = new URL(request.url);
    const schemaId = url.searchParams.get("schema_id");
    const documentType = url.searchParams.get("document_type");
    const activeOnly = url.searchParams.get("active_only") !== "false";

    let query = supabase
      .from("few_shot_examples")
      .select("*, documents(id, file_name), extraction_schemas(id, name)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (schemaId) {
      query = query.eq("schema_id", schemaId);
    }
    if (documentType) {
      query = query.eq("document_type", documentType);
    }
    if (activeOnly) {
      query = query.eq("is_active", true);
    }

    const { data, error } = await query;

    if (error) {
      return errors.internal("Failed to fetch few-shot examples", error.message);
    }

    return NextResponse.json({ data: data ?? [] });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const body = await request.json();
    const parsed = createFewShotSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError("Validation failed", parsed.error.flatten());
    }

    const { data, error } = await supabase
      .from("few_shot_examples")
      .insert({
        ...parsed.data,
        user_id: user.id,
      })
      .select()
      .single();

    if (error) {
      return errors.internal("Failed to create few-shot example", error.message);
    }

    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return errors.badRequest("id parameter is required");
    }

    const { error } = await supabase
      .from("few_shot_examples")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      return errors.internal("Failed to delete few-shot example", error.message);
    }

    return NextResponse.json({ data: { deleted: true } });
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

    const body = await request.json();
    const { id, is_active } = body;

    if (!id || typeof is_active !== "boolean") {
      return errors.badRequest("id and is_active are required");
    }

    const { data, error } = await supabase
      .from("few_shot_examples")
      .update({ is_active })
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error) {
      return errors.internal("Failed to update few-shot example", error.message);
    }

    return NextResponse.json({ data });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
