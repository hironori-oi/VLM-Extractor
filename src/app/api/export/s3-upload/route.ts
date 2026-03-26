import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { uploadToS3, generateS3Key } from "@/lib/storage/s3-client";
import { generateCsv } from "@/lib/export/csv-generator";
import { encodeString } from "@/lib/export/encoding";
import type { ExtractionResult, ExtractionField } from "@/types";
import type { S3Config } from "@/lib/validators/s3-config";

/**
 * POST /api/export/s3-upload
 * Export extraction results as CSV and upload to S3.
 * Body: { result_ids?: string[], batch_job_id?: string }
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const body = await request.json();
    const { result_ids, batch_job_id } = body as {
      result_ids?: string[];
      batch_job_id?: string;
    };

    if (!result_ids && !batch_job_id) {
      return errors.badRequest(
        "result_ids または batch_job_id のいずれかを指定してください"
      );
    }

    // Load S3 config
    const { data: configRow, error: configError } = await supabase
      .from("prompt_templates")
      .select("content")
      .eq("user_id", user.id)
      .eq("template_type", "s3_config")
      .single();

    if (configError || !configRow) {
      return errors.badRequest("S3接続設定が未設定です。設定画面からS3を設定してください。");
    }

    let s3Config: S3Config;
    try {
      s3Config = JSON.parse(configRow.content) as S3Config;
    } catch {
      return errors.internal("S3設定の読み込みに失敗しました");
    }

    // Fetch results
    let results: ExtractionResult[];

    if (batch_job_id) {
      const { data: job } = await supabase
        .from("batch_jobs")
        .select("id")
        .eq("id", batch_job_id)
        .eq("user_id", user.id)
        .single();

      if (!job) {
        return errors.notFound("バッチジョブが見つかりません");
      }

      const { data, error } = await supabase
        .from("extraction_results")
        .select("*")
        .eq("batch_job_id", batch_job_id)
        .eq("user_id", user.id);

      if (error) {
        return errors.internal("結果の取得に失敗しました", error.message);
      }
      results = (data ?? []) as ExtractionResult[];
    } else {
      const { data, error } = await supabase
        .from("extraction_results")
        .select("*")
        .in("id", result_ids!)
        .eq("user_id", user.id);

      if (error) {
        return errors.internal("結果の取得に失敗しました", error.message);
      }
      results = (data ?? []) as ExtractionResult[];
    }

    if (results.length === 0) {
      return errors.notFound("エクスポート対象の結果がありません");
    }

    // Fetch schema & fields
    const schemaId = results[0].schema_id;

    const [schemaRes, fieldsRes] = await Promise.all([
      supabase
        .from("extraction_schemas")
        .select("name")
        .eq("id", schemaId)
        .single(),
      supabase
        .from("extraction_fields")
        .select("*")
        .eq("schema_id", schemaId)
        .order("sort_order", { ascending: true }),
    ]);

    if (!schemaRes.data || !fieldsRes.data) {
      return errors.internal("スキーマ情報の取得に失敗しました");
    }

    const schemaName = schemaRes.data.name;
    const fields = fieldsRes.data as ExtractionField[];

    // Generate CSV
    const csvContent = generateCsv({
      fields,
      results,
      useCorrectedData: true,
    });
    const encoded = encodeString(csvContent, "utf-8-bom");

    // Upload to S3
    const s3Key = generateS3Key(schemaName);
    const uploadResult = await uploadToS3({
      config: s3Config,
      key: s3Key,
      body: Buffer.from(encoded),
      contentType: "text/csv; charset=utf-8",
    });

    if (!uploadResult.success) {
      return errors.internal(
        "S3アップロードに失敗しました",
        uploadResult.message
      );
    }

    return NextResponse.json({
      data: {
        success: true,
        key: uploadResult.key,
        message: `S3にアップロードしました: ${uploadResult.key}`,
      },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
