import type { CorrectionType } from "@/types";

export interface CorrectionPattern {
  field_key: string;
  correction_type: CorrectionType;
  count: number;
  examples: Array<{
    raw_value: string | null;
    corrected_value: string | null;
  }>;
}

export interface PromptImprovement {
  id: string;
  field_key: string;
  correction_type: CorrectionType;
  occurrence_count: number;
  suggestion: string;
  detail: string;
  examples: Array<{
    raw_value: string | null;
    corrected_value: string | null;
  }>;
  status: "pending" | "approved" | "rejected";
}

interface CorrectionLogRow {
  field_key: string;
  correction_type: CorrectionType;
  raw_value: string | null;
  corrected_value: string | null;
}

const THRESHOLD = 5; // Minimum occurrences to trigger a suggestion

/**
 * Analyze correction logs and detect frequent correction patterns.
 * A pattern is "frequent" when the same field_key + correction_type
 * combination appears THRESHOLD or more times.
 */
export function detectFrequentPatterns(
  logs: CorrectionLogRow[]
): CorrectionPattern[] {
  const patternMap = new Map<
    string,
    {
      field_key: string;
      correction_type: CorrectionType;
      count: number;
      examples: Array<{
        raw_value: string | null;
        corrected_value: string | null;
      }>;
    }
  >();

  for (const log of logs) {
    const key = `${log.field_key}::${log.correction_type}`;
    const existing = patternMap.get(key);
    if (existing) {
      existing.count++;
      if (existing.examples.length < 3) {
        existing.examples.push({
          raw_value: log.raw_value,
          corrected_value: log.corrected_value,
        });
      }
    } else {
      patternMap.set(key, {
        field_key: log.field_key,
        correction_type: log.correction_type,
        count: 1,
        examples: [
          {
            raw_value: log.raw_value,
            corrected_value: log.corrected_value,
          },
        ],
      });
    }
  }

  return Array.from(patternMap.values())
    .filter((p) => p.count >= THRESHOLD)
    .sort((a, b) => b.count - a.count);
}

/**
 * Generate human-readable improvement suggestions from detected patterns.
 */
export function generateImprovements(
  patterns: CorrectionPattern[]
): PromptImprovement[] {
  return patterns.map((pattern, index) => {
    const { suggestion, detail } = buildSuggestionText(pattern);
    return {
      id: `improvement-${index}-${pattern.field_key}-${pattern.correction_type}`,
      field_key: pattern.field_key,
      correction_type: pattern.correction_type,
      occurrence_count: pattern.count,
      suggestion,
      detail,
      examples: pattern.examples,
      status: "pending" as const,
    };
  });
}

function buildSuggestionText(pattern: CorrectionPattern): {
  suggestion: string;
  detail: string;
} {
  const fieldName = pattern.field_key;

  switch (pattern.correction_type) {
    case "format_error": {
      const formatExamples = pattern.examples
        .filter((e) => e.raw_value && e.corrected_value)
        .map((e) => `"${e.raw_value}" -> "${e.corrected_value}"`)
        .join(", ");
      return {
        suggestion: `${fieldName}フィールドの出力フォーマットをプロンプトに明記する`,
        detail: `${fieldName}で書式の修正が${pattern.count}回発生しています。${formatExamples ? `例: ${formatExamples}` : ""}プロンプトに期待するフォーマットを明示的に記述してください。`,
      };
    }
    case "wrong_value": {
      return {
        suggestion: `${fieldName}フィールドの抽出条件をプロンプトで詳しく説明する`,
        detail: `${fieldName}で値の誤りが${pattern.count}回発生しています。フィールドの説明文に、どの情報を抽出すべきかの具体的な指示を追加してください。`,
      };
    }
    case "missing": {
      return {
        suggestion: `${fieldName}フィールドが見落とされないよう、プロンプトに必須指示を追加する`,
        detail: `${fieldName}の値が欠落するケースが${pattern.count}回発生しています。プロンプトに「${fieldName}は必ず抽出すること」という指示を追加してください。`,
      };
    }
    case "extra_field": {
      return {
        suggestion: `${fieldName}フィールドが不要な場合の条件をプロンプトに記述する`,
        detail: `${fieldName}に不要な値が抽出されるケースが${pattern.count}回発生しています。プロンプトに、このフィールドを抽出すべき条件を明確に記述してください。`,
      };
    }
    default: {
      return {
        suggestion: `${fieldName}フィールドのプロンプト記述を見直す`,
        detail: `${fieldName}で修正が${pattern.count}回発生しています。`,
      };
    }
  }
}

/**
 * Full pipeline: take raw correction logs, detect patterns, generate suggestions.
 */
export function analyzeCorrections(
  logs: CorrectionLogRow[]
): PromptImprovement[] {
  const patterns = detectFrequentPatterns(logs);
  return generateImprovements(patterns);
}
