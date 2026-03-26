import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { s3ConfigSchema } from "@/lib/validators/s3-config";
import { testS3Connection } from "@/lib/storage/s3-client";

/**
 * POST /api/settings/s3/test
 * Test S3 connection with the provided config.
 */
export async function POST(request: Request) {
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

    const result = await testS3Connection(parsed.data);

    return NextResponse.json({ data: result });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
