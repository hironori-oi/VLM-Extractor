/**
 * Generate text embeddings using OpenAI text-embedding-3-small.
 * Used for similar document search via pgvector.
 */

const EMBEDDING_MODEL = "text-embedding-3-small";
const EMBEDDING_DIMENSIONS = 512;

export interface EmbeddingResult {
  embedding: number[];
  model: string;
  dimensions: number;
}

/**
 * Generate an embedding vector for the given text using OpenAI API.
 * Returns null if the API key is not configured or the call fails.
 */
export async function generateEmbedding(
  text: string,
  apiKey?: string
): Promise<EmbeddingResult | null> {
  const key = apiKey ?? process.env.OPENAI_API_KEY;
  if (!key) {
    console.warn("[embedding] No OpenAI API key available, skipping embedding generation");
    return null;
  }

  // Truncate to ~8000 tokens worth of text (rough estimate: 4 chars per token)
  const truncatedText = text.slice(0, 32000);

  try {
    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: EMBEDDING_MODEL,
        input: truncatedText,
        dimensions: EMBEDDING_DIMENSIONS,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      console.error("[embedding] API error:", response.status, errBody);
      return null;
    }

    const data = await response.json();
    const embedding = data?.data?.[0]?.embedding;

    if (!Array.isArray(embedding)) {
      console.error("[embedding] Unexpected response format");
      return null;
    }

    return {
      embedding,
      model: EMBEDDING_MODEL,
      dimensions: EMBEDDING_DIMENSIONS,
    };
  } catch (error) {
    console.error("[embedding] Failed to generate:", error);
    return null;
  }
}

/**
 * Build a text representation of extraction data for embedding generation.
 */
export function buildEmbeddingText(
  extractionData: Record<string, unknown>,
  fileName?: string
): string {
  const parts: string[] = [];

  if (fileName) {
    parts.push(`file: ${fileName}`);
  }

  for (const [key, value] of Object.entries(extractionData)) {
    if (value !== null && value !== undefined) {
      if (typeof value === "object") {
        // Handle nested objects (e.g., {value: "xxx", confidence: 0.9})
        const obj = value as Record<string, unknown>;
        if ("value" in obj && obj.value !== null) {
          parts.push(`${key}: ${String(obj.value)}`);
        }
      } else {
        parts.push(`${key}: ${String(value)}`);
      }
    }
  }

  return parts.join("\n");
}
