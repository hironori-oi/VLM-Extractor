import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { s3ConfigSchema } from "@/lib/validators/s3-config";

const TEMPLATE_TYPE = "s3_config";
const TEMPLATE_NAME = "S3接続設定";

/**
 * GET /api/settings/s3
 * Fetch S3 connection settings from prompt_templates (template_type='s3_config').
 * Secret key is masked in the response.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const { data, error } = await supabase
      .from("prompt_templates")
      .select("*")
      .eq("user_id", user.id)
      .eq("template_type", TEMPLATE_TYPE)
      .single();

    if (error && error.code !== "PGRST116") {
      return errors.internal("Failed to fetch S3 config", error.message);
    }

    if (!data) {
      return NextResponse.json({ data: null });
    }

    // Parse stored JSON config, mask secret key
    try {
      const config = JSON.parse(data.content);
      return NextResponse.json({
        data: {
          endpoint: config.endpoint ?? "",
          bucket_name: config.bucket_name ?? "",
          region: config.region ?? "ap-northeast-1",
          access_key_id: config.access_key_id ?? "",
          has_secret_key: !!config.secret_access_key,
          path_prefix: config.path_prefix ?? "",
        },
      });
    } catch {
      return NextResponse.json({ data: null });
    }
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}

/**
 * PUT /api/settings/s3
 * Save/update S3 connection settings.
 */
export async function PUT(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const body = await request.json();
    const parsed = s3ConfigSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError(
        "Validation failed",
        parsed.error.flatten()
      );
    }

    const configJson = JSON.stringify(parsed.data);

    // Upsert: update existing or create new
    const { data: existing } = await supabase
      .from("prompt_templates")
      .select("id")
      .eq("user_id", user.id)
      .eq("template_type", TEMPLATE_TYPE)
      .single();

    if (existing) {
      const { error } = await supabase
        .from("prompt_templates")
        .update({
          content: configJson,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id);

      if (error) {
        return errors.internal("Failed to update S3 config", error.message);
      }
    } else {
      const { error } = await supabase.from("prompt_templates").insert({
        name: TEMPLATE_NAME,
        template_type: TEMPLATE_TYPE,
        content: configJson,
        is_default: false,
        user_id: user.id,
      });

      if (error) {
        return errors.internal("Failed to create S3 config", error.message);
      }
    }

    return NextResponse.json({
      data: { success: true, message: "S3設定を保存しました" },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
