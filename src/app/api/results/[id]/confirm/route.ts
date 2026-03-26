import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { accumulateFewShot } from "@/lib/feedback/few-shot-accumulator";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const { data, error } = await supabase
      .from("extraction_results")
      .update({
        is_confirmed: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return errors.notFound("Result not found");
      }
      return errors.internal("Failed to confirm result", error.message);
    }

    // Accumulate few-shot example on confirmation (fire-and-forget, non-blocking)
    const fewShotResult = await accumulateFewShot({
      supabase,
      resultId: id,
      userId: user.id,
    }).catch((err) => {
      console.error("[few-shot] Accumulation failed:", err);
      return { accumulated: false, reason: "exception" };
    });

    return NextResponse.json({
      data,
      few_shot: fewShotResult,
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
