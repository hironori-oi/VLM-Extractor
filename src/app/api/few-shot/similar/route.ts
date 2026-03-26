import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { findSimilarFewShots } from "@/lib/feedback/similar-document-search";
import {
  generateEmbedding,
  buildEmbeddingText,
} from "@/lib/feedback/embedding-generator";

/**
 * GET /api/few-shot/similar?document_id=xxx&schema_id=xxx
 * Find similar few-shot examples for a given document.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const url = new URL(request.url);
    const documentId = url.searchParams.get("document_id");
    const schemaId = url.searchParams.get("schema_id");

    if (!documentId || !schemaId) {
      return errors.badRequest("document_id and schema_id are required");
    }

    // Fetch the document's latest extraction result to build embedding
    const { data: result } = await supabase
      .from("extraction_results")
      .select("extracted_data, corrected_data")
      .eq("document_id", documentId)
      .eq("schema_id", schemaId)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    let embedding: number[] | null = null;

    if (result) {
      const data = (result.corrected_data ?? result.extracted_data) as Record<
        string,
        unknown
      >;
      const text = buildEmbeddingText(data);
      if (text) {
        const embeddingResult = await generateEmbedding(text);
        embedding = embeddingResult?.embedding ?? null;
      }
    }

    // Detect document type from extraction data for fallback search
    const extractionData = result
      ? ((result.corrected_data ?? result.extracted_data) as Record<string, unknown>)
      : {};
    const { detectDocumentType } = await import(
      "@/lib/feedback/few-shot-accumulator"
    );
    const documentType = detectDocumentType(extractionData);

    const similar = await findSimilarFewShots({
      supabase,
      schemaId,
      embedding,
      documentType: documentType !== "other" ? documentType : undefined,
      limit: 3,
    });

    return NextResponse.json({ data: similar });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
