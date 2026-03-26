import { z } from "zod";

export const s3ConfigSchema = z.object({
  endpoint: z.string().url("有効なURLを入力してください"),
  bucket_name: z
    .string()
    .min(1, "バケット名は必須です")
    .max(63)
    .regex(
      /^[a-z0-9][a-z0-9.\-]*[a-z0-9]$/,
      "バケット名はS3命名規則に従ってください"
    ),
  region: z.string().min(1, "リージョンは必須です").default("ap-northeast-1"),
  access_key_id: z.string().min(1, "アクセスキーIDは必須です"),
  secret_access_key: z.string().min(1, "シークレットアクセスキーは必須です"),
  path_prefix: z.string().max(200).optional(),
});

export type S3Config = z.infer<typeof s3ConfigSchema>;

export const s3ConfigUpdateSchema = s3ConfigSchema.partial({
  secret_access_key: true,
});

export type S3ConfigUpdate = z.infer<typeof s3ConfigUpdateSchema>;
