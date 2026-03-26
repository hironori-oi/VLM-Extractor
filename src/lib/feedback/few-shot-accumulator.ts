import type { SupabaseClient } from "@supabase/supabase-js";
import type { DocumentType } from "@/types";

const MAX_EXAMPLES_PER_GROUP = 10;
const MAX_CORRECTION_RATE = 0.5;

/**
 * Document type keywords for auto-detection from extraction data.
 */
const DOCUMENT_TYPE_KEYWORDS: Record<DocumentType, string[]> = {
  invoice: ["請求書", "invoice", "御請求", "請求金額", "請求日"],
  delivery_note: ["納品書", "delivery", "納品日", "納品先"],
  quotation: ["見積書", "quotation", "見積", "見積日", "見積金額"],
  purchase_order: ["注文書", "発注書", "purchase order", "注文日", "発注日"],
  receipt: ["領収書", "receipt", "領収日", "領収金額"],
  other: [],
};

/**
 * Auto-detect document type from extraction data.
 */
export function detectDocumentType(
  extractionData: Record<string, unknown>
): DocumentType {
  const dataString = JSON.stringify(extractionData).toLowerCase();

  let bestMatch: DocumentType = "other";
  let bestScore = 0;

  for (const [docType, keywords] of Object.entries(DOCUMENT_TYPE_KEYWORDS)) {
    if (docType === "other") continue;
    let score = 0;
    for (const keyword of keywords) {
      if (dataString.includes(keyword.toLowerCase())) {
        score++;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestMatch = docType as DocumentType;
    }
  }

  return bestMatch;
}

/**
 * Calculate the correction rate for a result.
 * Returns 0-1 representing the proportion of fields that were corrected.
 */
export function calculateCorrectionRate(
  extractedData: Record<string, unknown>,
  correctedData: Record<string, unknown> | null
): number {
  if (!correctedData) return 0;

  const allKeys = new Set([
    ...Object.keys(extractedData),
    ...Object.keys(correctedData),
  ]);

  if (allKeys.size === 0) return 0;

  let changedCount = 0;
  for (const key of allKeys) {
    if (JSON.stringify(extractedData[key]) !== JSON.stringify(correctedData[key])) {
      changedCount++;
    }
  }

  return changedCount / allKeys.size;
}

/**
 * Accumulate a few-shot example when a result is confirmed.
 * Returns true if accumulated, false if skipped.
 */
export async function accumulateFewShot(params: {
  supabase: SupabaseClient;
  resultId: string;
  userId: string;
}): Promise<{ accumulated: boolean; reason?: string }> {
  const { supabase, resultId, userId } = params;

  // Fetch the result
  const { data: result, error: resultError } = await supabase
    .from("extraction_results")
    .select("*")
    .eq("id", resultId)
    .single();

  if (resultError || !result) {
    return { accumulated: false, reason: "result_not_found" };
  }

  const extractedData = result.extracted_data as Record<string, unknown>;
  const correctedData = result.corrected_data as Record<string, unknown> | null;

  // Check correction rate -- skip if too many corrections (low quality)
  const correctionRate = calculateCorrectionRate(extractedData, correctedData);
  if (correctionRate > MAX_CORRECTION_RATE) {
    return {
      accumulated: false,
      reason: `correction_rate_too_high: ${(correctionRate * 100).toFixed(0)}%`,
    };
  }

  // Use corrected data if available, otherwise extracted data
  const finalData = correctedData ?? extractedData;

  // Detect document type
  const documentType = detectDocumentType(finalData);

  // Check for existing examples with same document_id
  const { data: existing } = await supabase
    .from("few_shot_examples")
    .select("id")
    .eq("document_id", result.document_id)
    .eq("schema_id", result.schema_id)
    .limit(1);

  if (existing && existing.length > 0) {
    return { accumulated: false, reason: "duplicate_document" };
  }

  // Check count of active examples for same schema + document type
  const { count } = await supabase
    .from("few_shot_examples")
    .select("id", { count: "exact", head: true })
    .eq("schema_id", result.schema_id)
    .eq("document_type", documentType)
    .eq("is_active", true);

  // If at limit, deactivate the oldest
  if (count !== null && count >= MAX_EXAMPLES_PER_GROUP) {
    const { data: oldest } = await supabase
      .from("few_shot_examples")
      .select("id")
      .eq("schema_id", result.schema_id)
      .eq("document_type", documentType)
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .limit(1);

    if (oldest && oldest.length > 0) {
      await supabase
        .from("few_shot_examples")
        .update({ is_active: false })
        .eq("id", oldest[0].id);
    }
  }

  // Insert the new few-shot example
  const { error: insertError } = await supabase
    .from("few_shot_examples")
    .insert({
      schema_id: result.schema_id,
      document_id: result.document_id,
      document_type: documentType,
      extraction_data: finalData,
      is_active: true,
      user_id: userId,
    });

  if (insertError) {
    console.error("[few-shot] Failed to insert:", insertError.message);
    return { accumulated: false, reason: `insert_error: ${insertError.message}` };
  }

  return { accumulated: true };
}
