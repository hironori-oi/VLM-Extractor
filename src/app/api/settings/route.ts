import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { aiModelConfigSchema } from "@/lib/validators/schemas";
import { z } from "zod";

const updatePromptsSchema = z.object({
  systemPrompt: z.string().optional(),
  extractionPrompt: z.string().optional(),
});

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    // Fetch AI model configs
    const { data: models, error: modelsError } = await supabase
      .from("ai_model_configs")
      .select("id, provider, model_id, base_url, role, is_active, settings, api_key_encrypted, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    // Add has_api_key flag and mask the actual key
    const safeModels = (models ?? []).map((m) => {
      const { api_key_encrypted, ...rest } = m;
      return {
        ...rest,
        has_api_key: !!api_key_encrypted,
      };
    });

    if (modelsError) {
      return errors.internal("Failed to fetch settings", modelsError.message);
    }

    // Fetch prompt templates
    const { data: templates, error: templatesError } = await supabase
      .from("prompt_templates")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    if (templatesError) {
      return errors.internal("Failed to fetch templates", templatesError.message);
    }

    return NextResponse.json({
      data: {
        models: safeModels,
        templates: templates ?? [],
      },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}

export async function PUT(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const body = await request.json();
    const parsed = aiModelConfigSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError("Validation failed", parsed.error.flatten());
    }

    const { api_key, ...configData } = parsed.data;

    // Check if config exists for this user
    const { data: existing } = await supabase
      .from("ai_model_configs")
      .select("id")
      .eq("user_id", user.id)
      .eq("provider", configData.provider)
      .eq("role", configData.role)
      .single();

    let result;
    if (existing) {
      // Update existing
      const updateData: Record<string, unknown> = {
        ...configData,
      };
      if (api_key) {
        updateData.api_key_encrypted = api_key;
      }

      const { data, error } = await supabase
        .from("ai_model_configs")
        .update(updateData)
        .eq("id", existing.id)
        .eq("user_id", user.id)
        .select("id, provider, model_id, base_url, role, is_active, settings, created_at")
        .single();

      if (error) {
        return errors.internal("Failed to update model config", error.message);
      }
      result = data;
    } else {
      // Create new
      const insertData: Record<string, unknown> = {
        ...configData,
        user_id: user.id,
      };
      if (api_key) {
        insertData.api_key_encrypted = api_key;
      }

      const { data, error } = await supabase
        .from("ai_model_configs")
        .insert(insertData)
        .select("id, provider, model_id, base_url, role, is_active, settings, created_at")
        .single();

      if (error) {
        return errors.internal("Failed to create model config", error.message);
      }
      result = data;
    }

    return NextResponse.json({ data: result });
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
    const parsed = updatePromptsSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError("Validation failed", parsed.error.flatten());
    }

    const results: Record<string, unknown> = {};

    for (const [key, templateType] of [
      ["systemPrompt", "system"],
      ["extractionPrompt", "extraction"],
    ] as const) {
      const content = parsed.data[key];
      if (content === undefined) continue;

      // Upsert: update existing or create new
      const { data: existing } = await supabase
        .from("prompt_templates")
        .select("id")
        .eq("user_id", user.id)
        .eq("template_type", templateType)
        .single();

      if (existing) {
        const { data, error } = await supabase
          .from("prompt_templates")
          .update({ content, updated_at: new Date().toISOString() })
          .eq("id", existing.id)
          .select()
          .single();
        if (error) return errors.internal(`Failed to update ${templateType} prompt`, error.message);
        results[key] = data;
      } else {
        const { data, error } = await supabase
          .from("prompt_templates")
          .insert({
            name: templateType === "system" ? "システムプロンプト" : "抽出プロンプト",
            template_type: templateType,
            content,
            is_default: true,
            user_id: user.id,
          })
          .select()
          .single();
        if (error) return errors.internal(`Failed to create ${templateType} prompt`, error.message);
        results[key] = data;
      }
    }

    return NextResponse.json({ data: results });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
