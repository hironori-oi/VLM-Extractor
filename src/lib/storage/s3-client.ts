import {
  S3Client,
  PutObjectCommand,
  HeadBucketCommand,
} from "@aws-sdk/client-s3";
import type { S3Config } from "@/lib/validators/s3-config";

/**
 * Create an S3Client instance from config.
 * Supports S3-compatible services (MinIO, Cloudflare R2, etc.)
 * via custom endpoint.
 */
export function createS3Client(config: S3Config): S3Client {
  return new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    credentials: {
      accessKeyId: config.access_key_id,
      secretAccessKey: config.secret_access_key,
    },
    forcePathStyle: true, // Required for most S3-compatible services
  });
}

/**
 * Test S3 connection by sending a HEAD request to the bucket.
 * Returns true if connection is successful, false otherwise.
 */
export async function testS3Connection(config: S3Config): Promise<{
  success: boolean;
  message: string;
}> {
  try {
    const client = createS3Client(config);
    await client.send(
      new HeadBucketCommand({ Bucket: config.bucket_name })
    );
    return { success: true, message: "接続成功" };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "不明なエラーが発生しました";
    return { success: false, message };
  }
}

/**
 * Upload a file (Buffer) to S3.
 * Returns the S3 key of the uploaded object.
 */
export async function uploadToS3(params: {
  config: S3Config;
  key: string;
  body: Buffer | Uint8Array | string;
  contentType: string;
}): Promise<{ success: boolean; key: string; message?: string }> {
  try {
    const client = createS3Client(params.config);
    const fullKey = params.config.path_prefix
      ? `${params.config.path_prefix.replace(/\/+$/, "")}/${params.key}`
      : params.key;

    await client.send(
      new PutObjectCommand({
        Bucket: params.config.bucket_name,
        Key: fullKey,
        Body: params.body,
        ContentType: params.contentType,
      })
    );

    return { success: true, key: fullKey };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "アップロードに失敗しました";
    return { success: false, key: params.key, message };
  }
}

/**
 * Generate S3 key for an exported CSV file.
 * Pattern: {schema_name}_{date}.csv
 */
export function generateS3Key(schemaName: string): string {
  const safeName = schemaName
    .replace(/[^a-zA-Z0-9_\-\u3000-\u9FFF\uF900-\uFAFF]/g, "_")
    .replace(/_+/g, "_")
    .toLowerCase();
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `${safeName}_${date}.csv`;
}
