import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";

interface SchemaAccuracy {
  schema_id: string;
  schema_name: string;
  avg_confidence: number;
  correction_rate: number;
  extraction_count: number;
}

interface FieldAccuracy {
  field_key: string;
  display_name: string;
  avg_confidence: number;
  correction_count: number;
  extraction_count: number;
}

/**
 * GET /api/stats/accuracy
 * Returns schema-level and field-level accuracy statistics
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
    const schemaId = url.searchParams.get("schema_id");

    // Calculate date range
    let dateFilter: string | null = null;
    if (period === "7d") {
      dateFilter = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    } else if (period === "30d") {
      dateFilter = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    } else if (period === "90d") {
      dateFilter = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    }

    // Fetch extraction results
    let resultsQuery = supabase
      .from("extraction_results")
      .select("id, schema_id, confidence_scores, created_at, extraction_schemas!inner(name)")
      .eq("user_id", user.id);

    if (dateFilter) {
      resultsQuery = resultsQuery.gte("created_at", dateFilter);
    }
    if (schemaId) {
      resultsQuery = resultsQuery.eq("schema_id", schemaId);
    }

    const { data: results, error: resultsError } = await resultsQuery;

    if (resultsError) {
      return errors.internal("Failed to fetch extraction results", resultsError.message);
    }

    // Fetch correction logs for the same period
    let logsQuery = supabase
      .from("correction_logs")
      .select("field_key, schema_id, created_at")
      .eq("user_id", user.id);

    if (dateFilter) {
      logsQuery = logsQuery.gte("created_at", dateFilter);
    }
    if (schemaId) {
      logsQuery = logsQuery.eq("schema_id", schemaId);
    }

    const { data: logs, error: logsError } = await logsQuery;

    if (logsError) {
      return errors.internal("Failed to fetch correction logs", logsError.message);
    }

    // Fetch fields for display names (when schema_id is specified)
    let fieldDisplayNames: Record<string, string> = {};
    if (schemaId) {
      const { data: fields } = await supabase
        .from("extraction_fields")
        .select("field_key, display_name")
        .eq("schema_id", schemaId);

      if (fields) {
        fieldDisplayNames = Object.fromEntries(
          fields.map((f) => [f.field_key, f.display_name])
        );
      }
    }

    // --- Aggregate overall stats ---
    let totalConfidence = 0;
    let totalFieldCount = 0;
    const totalExtractions = results?.length ?? 0;
    const totalCorrections = logs?.length ?? 0;

    // --- Aggregate by schema ---
    const schemaMap = new Map<
      string,
      { name: string; confidenceSum: number; fieldCount: number; extractionCount: number; correctionCount: number }
    >();

    for (const result of results ?? []) {
      const scores = result.confidence_scores as Record<string, number> | null;
      if (!scores) continue;

      const schemaRel = result.extraction_schemas as unknown;
      const schemaName =
        (schemaRel && typeof schemaRel === "object" && "name" in schemaRel
          ? (schemaRel as { name: string }).name
          : "不明");

      if (!schemaMap.has(result.schema_id)) {
        schemaMap.set(result.schema_id, {
          name: schemaName,
          confidenceSum: 0,
          fieldCount: 0,
          extractionCount: 0,
          correctionCount: 0,
        });
      }

      const entry = schemaMap.get(result.schema_id)!;
      entry.extractionCount++;

      for (const score of Object.values(scores)) {
        if (typeof score === "number") {
          totalConfidence += score;
          totalFieldCount++;
          entry.confidenceSum += score;
          entry.fieldCount++;
        }
      }
    }

    // Count corrections by schema
    for (const log of logs ?? []) {
      const entry = schemaMap.get(log.schema_id);
      if (entry) {
        entry.correctionCount++;
      }
    }

    const bySchema: SchemaAccuracy[] = Array.from(schemaMap.entries()).map(
      ([id, stats]) => ({
        schema_id: id,
        schema_name: stats.name,
        avg_confidence:
          stats.fieldCount > 0
            ? Math.round((stats.confidenceSum / stats.fieldCount) * 1000) / 1000
            : 0,
        correction_rate:
          stats.extractionCount > 0
            ? Math.round((stats.correctionCount / stats.extractionCount) * 1000) / 1000
            : 0,
        extraction_count: stats.extractionCount,
      })
    );

    // --- Aggregate by field (when schema_id is specified) ---
    const fieldMap = new Map<
      string,
      { confidenceSum: number; count: number; correctionCount: number }
    >();

    if (schemaId) {
      for (const result of results ?? []) {
        const scores = result.confidence_scores as Record<string, number> | null;
        if (!scores) continue;

        for (const [key, score] of Object.entries(scores)) {
          if (typeof score !== "number") continue;

          if (!fieldMap.has(key)) {
            fieldMap.set(key, { confidenceSum: 0, count: 0, correctionCount: 0 });
          }
          const entry = fieldMap.get(key)!;
          entry.confidenceSum += score;
          entry.count++;
        }
      }

      // Count corrections by field
      for (const log of logs ?? []) {
        const entry = fieldMap.get(log.field_key);
        if (entry) {
          entry.correctionCount++;
        }
      }
    }

    const byField: FieldAccuracy[] = Array.from(fieldMap.entries())
      .map(([key, stats]) => ({
        field_key: key,
        display_name: fieldDisplayNames[key] ?? key,
        avg_confidence:
          stats.count > 0
            ? Math.round((stats.confidenceSum / stats.count) * 1000) / 1000
            : 0,
        correction_count: stats.correctionCount,
        extraction_count: stats.count,
      }))
      .sort((a, b) => a.avg_confidence - b.avg_confidence); // Show lowest accuracy first

    const overallAvgConfidence =
      totalFieldCount > 0
        ? Math.round((totalConfidence / totalFieldCount) * 1000) / 1000
        : 0;

    const overallCorrectionRate =
      totalExtractions > 0
        ? Math.round((totalCorrections / totalExtractions) * 1000) / 1000
        : 0;

    return NextResponse.json({
      data: {
        period,
        overall: {
          avg_confidence: overallAvgConfidence,
          correction_rate: overallCorrectionRate,
          total_extractions: totalExtractions,
        },
        by_schema: bySchema,
        by_field: byField,
      },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
