import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { z } from "zod";
import { masterMatchTypeSchema } from "@/lib/validators/schemas";

const matchRequestSchema = z.object({
  value: z.string().min(1),
  dataset_id: z.string().uuid(),
  match_type: masterMatchTypeSchema,
  limit: z.number().int().min(1).max(100).default(10),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const body = await request.json();
    const parsed = matchRequestSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError("Validation failed", parsed.error.flatten());
    }

    const { value, dataset_id, match_type, limit } = parsed.data;

    // Verify dataset ownership
    const { error: datasetError } = await supabase
      .from("master_datasets")
      .select("id")
      .eq("id", dataset_id)
      .eq("user_id", user.id)
      .single();

    if (datasetError) {
      return errors.notFound("Master dataset not found");
    }

    // Check exact match first (value or aliases)
    const { data: exactMatches } = await supabase
      .from("master_records")
      .select("*")
      .eq("dataset_id", dataset_id)
      .or(`value.eq.${value},aliases.cs.{"${value}"}`);

    const exactMatch = exactMatches && exactMatches.length > 0 ? exactMatches[0] : null;

    let candidates: typeof exactMatches = [];

    switch (match_type) {
      case "exact":
        // Already handled above
        candidates = exactMatches ?? [];
        break;

      case "prefix":
        {
          const { data } = await supabase
            .from("master_records")
            .select("*")
            .eq("dataset_id", dataset_id)
            .ilike("value", `${escapeLike(value)}%`)
            .limit(limit);
          candidates = data ?? [];
        }
        break;

      case "suffix":
        {
          const { data } = await supabase
            .from("master_records")
            .select("*")
            .eq("dataset_id", dataset_id)
            .ilike("value", `%${escapeLike(value)}`)
            .limit(limit);
          candidates = data ?? [];
        }
        break;

      case "partial":
        {
          const { data } = await supabase
            .from("master_records")
            .select("*")
            .eq("dataset_id", dataset_id)
            .ilike("value", `%${escapeLike(value)}%`)
            .limit(limit);
          candidates = data ?? [];
        }
        break;

      case "fuzzy":
        {
          // Use pg_trgm similarity() via RPC
          const { data } = await supabase.rpc("match_master_fuzzy", {
            p_dataset_id: dataset_id,
            p_value: value,
            p_limit: limit,
          });
          candidates = data ?? [];
        }
        break;
    }

    return NextResponse.json({
      data: {
        exact_match: exactMatch,
        candidates: (candidates ?? []).filter(
          (c) => !exactMatch || c.id !== exactMatch.id
        ),
      },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}

function escapeLike(str: string): string {
  return str.replace(/[%_\\]/g, "\\$&");
}
