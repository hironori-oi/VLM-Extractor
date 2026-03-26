import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";

/**
 * GET /api/settings/usage - Aggregate API usage by model and period
 *
 * Query params:
 *   period: "7d" | "30d" | "all" (default: "30d")
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const url = new URL(request.url);
    const period = url.searchParams.get("period") ?? "30d";

    // Build date filter
    let fromDate: string | null = null;
    if (period === "7d") {
      fromDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    } else if (period === "30d") {
      fromDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    }
    // "all" -> no date filter

    let query = supabase
      .from("api_usage_logs")
      .select("input_tokens, output_tokens, estimated_cost, created_at, model_config_id")
      .eq("user_id", user.id);

    if (fromDate) {
      query = query.gte("created_at", fromDate);
    }

    const { data: logs, error } = await query;

    if (error) {
      return errors.internal("Failed to fetch usage logs", error.message);
    }

    // Also fetch model config details to get model_id and provider
    const { data: configs } = await supabase
      .from("ai_model_configs")
      .select("id, provider, model_id")
      .eq("user_id", user.id);

    const configMap = new Map(
      (configs ?? []).map((c) => [c.id, { provider: c.provider, model_id: c.model_id }])
    );

    // Aggregate by model
    const byModel: Record<
      string,
      {
        provider: string;
        model_id: string;
        call_count: number;
        input_tokens: number;
        output_tokens: number;
        estimated_cost: number;
      }
    > = {};

    let totalCalls = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let totalCost = 0;

    for (const log of logs ?? []) {
      const config = configMap.get(log.model_config_id);
      const key = config ? `${config.provider}/${config.model_id}` : log.model_config_id;

      if (!byModel[key]) {
        byModel[key] = {
          provider: config?.provider ?? "unknown",
          model_id: config?.model_id ?? "unknown",
          call_count: 0,
          input_tokens: 0,
          output_tokens: 0,
          estimated_cost: 0,
        };
      }

      byModel[key].call_count += 1;
      byModel[key].input_tokens += log.input_tokens ?? 0;
      byModel[key].output_tokens += log.output_tokens ?? 0;
      byModel[key].estimated_cost += log.estimated_cost ?? 0;

      totalCalls += 1;
      totalInputTokens += log.input_tokens ?? 0;
      totalOutputTokens += log.output_tokens ?? 0;
      totalCost += log.estimated_cost ?? 0;
    }

    return NextResponse.json({
      data: {
        period,
        summary: {
          total_calls: totalCalls,
          total_input_tokens: totalInputTokens,
          total_output_tokens: totalOutputTokens,
          total_cost: Math.round(totalCost * 1_000_000) / 1_000_000,
        },
        by_model: Object.values(byModel).map((m) => ({
          ...m,
          estimated_cost: Math.round(m.estimated_cost * 1_000_000) / 1_000_000,
        })),
      },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
