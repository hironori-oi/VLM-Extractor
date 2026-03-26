import type { SupabaseClient } from "@supabase/supabase-js";
import type { FewShotExample } from "@/types";

export interface SimilarFewShotResult {
  example: FewShotExample;
  similarity: number;
  file_name: string | null;
}

/**
 * Search for similar documents using pgvector cosine similarity.
 * Falls back to metadata-based search if embedding column is not available.
 */
export async function findSimilarFewShots(params: {
  supabase: SupabaseClient;
  schemaId: string;
  embedding?: number[] | null;
  documentType?: string;
  limit?: number;
}): Promise<SimilarFewShotResult[]> {
  const { supabase, schemaId, embedding, documentType, limit = 3 } = params;

  // Try vector search first if embedding is available
  if (embedding && embedding.length > 0) {
    try {
      const vectorResults = await searchByVector(supabase, {
        schemaId,
        embedding,
        documentType,
        limit,
      });
      if (vectorResults.length > 0) {
        return vectorResults;
      }
    } catch (error) {
      // Vector search failed (e.g., embedding column doesn't exist)
      console.warn("[similar-search] Vector search failed, falling back to metadata:", error);
    }
  }

  // Fallback: metadata-based search
  return searchByMetadata(supabase, { schemaId, documentType, limit });
}

/**
 * pgvector cosine similarity search.
 */
async function searchByVector(
  supabase: SupabaseClient,
  params: {
    schemaId: string;
    embedding: number[];
    documentType?: string;
    limit: number;
  }
): Promise<SimilarFewShotResult[]> {
  const { schemaId, embedding, documentType, limit } = params;

  // Use RPC for vector similarity search
  const { data, error } = await supabase.rpc("match_few_shot_examples", {
    query_embedding: JSON.stringify(embedding),
    match_schema_id: schemaId,
    match_document_type: documentType ?? null,
    match_count: limit,
  });

  if (error) {
    throw error;
  }

  if (!data || data.length === 0) {
    return [];
  }

  return data.map((row: Record<string, unknown>) => ({
    example: {
      id: row.id as string,
      schema_id: row.schema_id as string,
      document_id: row.document_id as string,
      document_type: row.document_type as FewShotExample["document_type"],
      extraction_data: row.extraction_data as Record<string, unknown>,
      is_active: row.is_active as boolean,
      user_id: row.user_id as string,
      created_at: row.created_at as string,
    },
    similarity: row.similarity as number,
    file_name: (row.file_name as string) ?? null,
  }));
}

/**
 * Fallback: metadata-based search using schema_id and document_type.
 * Prioritizes most recently created active examples.
 */
async function searchByMetadata(
  supabase: SupabaseClient,
  params: {
    schemaId: string;
    documentType?: string;
    limit: number;
  }
): Promise<SimilarFewShotResult[]> {
  const { schemaId, documentType, limit } = params;

  let query = supabase
    .from("few_shot_examples")
    .select("*, documents(file_name)")
    .eq("schema_id", schemaId)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (documentType) {
    query = query.eq("document_type", documentType);
  }

  const { data, error } = await query;

  if (error) {
    console.error("[similar-search] Metadata search failed:", error.message);
    return [];
  }

  if (!data || data.length === 0) {
    // If no results with specific document_type, try without it
    if (documentType) {
      return searchByMetadata(supabase, { schemaId, limit });
    }
    return [];
  }

  return data.map((row) => ({
    example: {
      id: row.id,
      schema_id: row.schema_id,
      document_id: row.document_id,
      document_type: row.document_type,
      extraction_data: row.extraction_data as Record<string, unknown>,
      is_active: row.is_active,
      user_id: row.user_id,
      created_at: row.created_at,
    },
    similarity: 0.5, // Default similarity for metadata-based results
    file_name: row.documents?.file_name ?? null,
  }));
}
