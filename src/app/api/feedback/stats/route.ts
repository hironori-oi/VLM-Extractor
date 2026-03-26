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
    const period = url.searchParams.get("period") ?? "30d";
    const schemaId = url.searchParams.get("schema_id");

    // Calculate date range
    let dateFilter: string | null = null;
    if (period === "7d") {
      dateFilter = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    } else if (period === "30d") {
      dateFilter = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    }

    // Build query for correction logs
    let query = supabase
      .from("correction_logs")
      .select("field_key, correction_type, created_at")
      .eq("user_id", user.id);

    if (dateFilter) {
      query = query.gte("created_at", dateFilter);
    }
    if (schemaId) {
      query = query.eq("schema_id", schemaId);
    }

    const { data: logs, error } = await query;

    if (error) {
      return errors.internal("Failed to fetch correction logs", error.message);
    }

    // Aggregate stats
    const byField: Record<string, { total: number; byType: Record<string, number> }> = {};
    const byType: Record<string, number> = {};
    let totalCorrections = 0;

    for (const log of logs ?? []) {
      totalCorrections++;

      // By field
      if (!byField[log.field_key]) {
        byField[log.field_key] = { total: 0, byType: {} };
      }
      byField[log.field_key].total++;
      byField[log.field_key].byType[log.correction_type] =
        (byField[log.field_key].byType[log.correction_type] || 0) + 1;

      // By type
      byType[log.correction_type] = (byType[log.correction_type] || 0) + 1;
    }

    // Sort fields by total corrections (top 10)
    const topFields = Object.entries(byField)
      .sort(([, a], [, b]) => b.total - a.total)
      .slice(0, 10)
      .map(([fieldKey, stats]) => ({
        field_key: fieldKey,
        total: stats.total,
        by_type: stats.byType,
      }));

    return NextResponse.json({
      data: {
        period,
        total_corrections: totalCorrections,
        by_type: byType,
        top_fields: topFields,
      },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
