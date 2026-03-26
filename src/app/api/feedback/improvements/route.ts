import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { analyzeCorrections } from "@/lib/feedback/prompt-improvement-analyzer";
import type { CorrectionType } from "@/types";

/**
 * GET /api/feedback/improvements
 * Analyze correction logs and return prompt improvement suggestions.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const url = new URL(request.url);
    const schemaId = url.searchParams.get("schema_id");

    // Fetch correction logs
    let query = supabase
      .from("correction_logs")
      .select("field_key, correction_type, raw_value, corrected_value")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1000);

    if (schemaId) {
      query = query.eq("schema_id", schemaId);
    }

    const { data: logs, error } = await query;

    if (error) {
      return errors.internal("Failed to fetch correction logs", error.message);
    }

    const typedLogs = (logs ?? []).map((log) => ({
      field_key: log.field_key as string,
      correction_type: log.correction_type as CorrectionType,
      raw_value: log.raw_value as string | null,
      corrected_value: log.corrected_value as string | null,
    }));

    const improvements = analyzeCorrections(typedLogs);

    return NextResponse.json({ data: improvements });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}

/**
 * POST /api/feedback/improvements
 * Apply an improvement suggestion by updating a prompt template.
 * Body: { field_key: string, suggestion: string, action: 'approve' | 'reject' }
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const body = await request.json();
    const { field_key, suggestion, action } = body as {
      field_key: string;
      suggestion: string;
      action: "approve" | "reject";
    };

    if (!field_key || !action) {
      return errors.badRequest("field_key and action are required");
    }

    if (action === "reject") {
      return NextResponse.json({
        data: { success: true, message: "提案を却下しました" },
      });
    }

    // Apply: append suggestion to extraction prompt
    const { data: template } = await supabase
      .from("prompt_templates")
      .select("id, content")
      .eq("user_id", user.id)
      .eq("template_type", "extraction")
      .single();

    if (template) {
      const updatedContent = `${template.content}\n\n/* 自動改善提案 (${field_key}) */\n${suggestion}`;
      const { error: updateError } = await supabase
        .from("prompt_templates")
        .update({
          content: updatedContent,
          updated_at: new Date().toISOString(),
        })
        .eq("id", template.id);

      if (updateError) {
        return errors.internal("Failed to apply improvement", updateError.message);
      }
    }

    return NextResponse.json({
      data: { success: true, message: "提案を適用しました" },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
