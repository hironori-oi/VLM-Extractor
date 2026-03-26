import type { FewShotExample } from "@/types";

export interface FewShotForPrompt {
  documentType: string;
  similarity?: number;
  extractionData: Record<string, unknown>;
}

/**
 * Document type display names for Japanese UI.
 */
const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  invoice: "請求書",
  delivery_note: "納品書",
  quotation: "見積書",
  purchase_order: "注文書",
  receipt: "領収書",
  other: "その他",
};

/**
 * Build the dynamic few-shot section for the extraction prompt.
 * Returns an empty string if no examples are provided.
 */
export function buildFewShotSection(examples: FewShotForPrompt[]): string {
  if (examples.length === 0) return "";

  let section = "\n## 類似帳票の抽出例（参考）\n\n";
  section += "以下は過去に正しく抽出された類似帳票の例です。参考にしてください。\n\n";

  for (let i = 0; i < examples.length; i++) {
    const example = examples[i];
    const label = DOCUMENT_TYPE_LABELS[example.documentType] ?? example.documentType;
    const similarity = example.similarity
      ? ` (類似度: ${(example.similarity * 100).toFixed(0)}%)`
      : "";

    section += `### 例${i + 1}: ${label}${similarity}\n\n`;
    section += "```json\n";
    section += JSON.stringify(formatExtractionData(example.extractionData), null, 2);
    section += "\n```\n\n";
  }

  return section;
}

/**
 * Format extraction data for prompt display.
 * Strips confidence scores and keeps only values.
 */
function formatExtractionData(
  data: Record<string, unknown>
): Record<string, unknown> {
  const formatted: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(data)) {
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      const obj = value as Record<string, unknown>;
      if ("value" in obj) {
        formatted[key] = obj.value;
      } else {
        formatted[key] = value;
      }
    } else if (Array.isArray(value)) {
      // Handle table rows
      formatted[key] = value.map((row) => {
        if (typeof row === "object" && row !== null) {
          return formatExtractionData(row as Record<string, unknown>);
        }
        return row;
      });
    } else {
      formatted[key] = value;
    }
  }

  return formatted;
}

/**
 * Convert FewShotExample entities to prompt-ready format.
 */
export function prepareFewShotExamples(
  examples: Array<{
    example: FewShotExample;
    similarity?: number;
  }>
): FewShotForPrompt[] {
  return examples.map(({ example, similarity }) => ({
    documentType: example.document_type,
    similarity,
    extractionData: example.extraction_data,
  }));
}
