/**
 * Parser for Chain-of-Thought (CoT) responses from Stage 2 extraction.
 * Separates the thinking process from the final extraction result.
 */

export interface CoTResponse {
  /** The step-by-step thinking process */
  thinking: string;
  /** The final extraction result */
  result: Record<string, { value: string | number | null; confidence: number }>;
}

/**
 * Parse a CoT response from the structured output.
 * The model is instructed to output { thinking: string, result: {...} }.
 */
export function parseCoTResponse(
  output: unknown
): CoTResponse {
  // Handle null/undefined
  if (!output || typeof output !== 'object') {
    return {
      thinking: '',
      result: {},
    };
  }

  const obj = output as Record<string, unknown>;

  // Extract thinking
  const thinking = typeof obj.thinking === 'string' ? obj.thinking : '';

  // Extract result
  let result: Record<string, { value: string | number | null; confidence: number }> = {};

  if (obj.result && typeof obj.result === 'object' && !Array.isArray(obj.result)) {
    const rawResult = obj.result as Record<string, unknown>;
    for (const [key, val] of Object.entries(rawResult)) {
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        const field = val as Record<string, unknown>;
        result[key] = {
          value: field.value !== undefined ? (field.value as string | number | null) : null,
          confidence: typeof field.confidence === 'number' ? clampConfidence(field.confidence) : 0,
        };
      }
    }
  }

  return { thinking, result };
}

/**
 * Extract the 4 CoT stages from the thinking text.
 * Returns structured sections for logging/display.
 */
export function extractCoTStages(thinking: string): {
  documentType: string;
  layoutAnalysis: string;
  fieldExtraction: string;
  consistencyCheck: string;
} {
  const stages = {
    documentType: '',
    layoutAnalysis: '',
    fieldExtraction: '',
    consistencyCheck: '',
  };

  if (!thinking) return stages;

  // Try to split by stage markers
  const markers = [
    { key: 'documentType' as const, patterns: ['帳票種類判定', 'ステップ1', 'Step 1'] },
    { key: 'layoutAnalysis' as const, patterns: ['レイアウト分析', 'ステップ2', 'Step 2'] },
    { key: 'fieldExtraction' as const, patterns: ['フィールド抽出', 'ステップ3', 'Step 3'] },
    { key: 'consistencyCheck' as const, patterns: ['整合性チェック', 'ステップ4', 'Step 4'] },
  ];

  // Find positions of each marker
  const positions: Array<{ key: keyof typeof stages; index: number }> = [];
  for (const marker of markers) {
    for (const pattern of marker.patterns) {
      const idx = thinking.indexOf(pattern);
      if (idx !== -1) {
        positions.push({ key: marker.key, index: idx });
        break;
      }
    }
  }

  // Sort by position
  positions.sort((a, b) => a.index - b.index);

  // Extract text between markers
  for (let i = 0; i < positions.length; i++) {
    const start = positions[i].index;
    const end = i + 1 < positions.length ? positions[i + 1].index : thinking.length;
    stages[positions[i].key] = thinking.slice(start, end).trim();
  }

  // If no markers found, put everything in documentType
  if (positions.length === 0) {
    stages.documentType = thinking;
  }

  return stages;
}

/**
 * Clamp confidence score to valid range [0.0, 1.0].
 */
function clampConfidence(value: number): number {
  return Math.max(0, Math.min(1, value));
}
