import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { getAiModel } from "@/lib/ai/provider";
import { generateText } from "ai";
import { getProviderModelList } from "@/components/settings/provider-models";
import type { AiProvider } from "@/types";

/**
 * POST /api/ai - Test AI model connection
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const body = await request.json();
    const { provider, model_id, api_key, base_url } = body as {
      provider: AiProvider;
      model_id: string;
      api_key?: string;
      base_url?: string;
    };

    if (!provider || !model_id) {
      return errors.badRequest("Provider and model_id are required");
    }

    // If no api_key provided, try to get it from the database
    let resolvedApiKey = api_key;
    if (!resolvedApiKey && provider !== "ollama") {
      const { data: config } = await supabase
        .from("ai_model_configs")
        .select("api_key_encrypted")
        .eq("user_id", user.id)
        .eq("provider", provider)
        .eq("is_active", true)
        .single();

      resolvedApiKey = config?.api_key_encrypted ?? undefined;
    }

    const model = await getAiModel(provider, model_id, resolvedApiKey, base_url);

    const result = await generateText({
      model,
      prompt: "Reply with exactly: CONNECTION_OK",
      maxOutputTokens: 20,
    });

    return NextResponse.json({
      data: {
        success: true,
        model: result.response.modelId,
        message: result.text,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        data: {
          success: false,
          message:
            error instanceof Error ? error.message : "Connection test failed",
        },
      },
      { status: 200 }
    );
  }
}

/**
 * GET /api/ai - List available provider models
 */
export async function GET() {
  return NextResponse.json({ data: getProviderModelList() });
}
