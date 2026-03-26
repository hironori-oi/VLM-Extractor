import type { CorrectionTypeValue } from "@/lib/validators/correction";

export interface CorrectionDiff {
  field_key: string;
  raw_value: string | null;
  corrected_value: string | null;
  correction_type: CorrectionTypeValue;
}

/**
 * Detect correction type automatically based on raw and corrected values.
 *
 * Rules:
 * - raw_value == null && corrected_value != null -> "missing"
 * - corrected_value == null (field deleted) -> "extra_field"
 * - raw_value and corrected_value differ only in format -> "format_error"
 * - otherwise -> "wrong_value"
 */
export function detectCorrectionType(
  rawValue: unknown,
  correctedValue: unknown
): CorrectionTypeValue {
  const rawIsEmpty = rawValue === undefined || rawValue === null || rawValue === "";
  const correctedIsEmpty =
    correctedValue === undefined || correctedValue === null || correctedValue === "";

  // Field was missing, now filled
  if (rawIsEmpty && !correctedIsEmpty) {
    return "missing";
  }

  // Field existed, now removed
  if (!rawIsEmpty && correctedIsEmpty) {
    return "extra_field";
  }

  // Both have values -- check if it's a format difference
  if (isFormatDifference(rawValue, correctedValue)) {
    return "format_error";
  }

  return "wrong_value";
}

/**
 * Check if the difference is only formatting (same semantic value, different format).
 * Examples: "1,000" vs "1000", "2024/01/01" vs "2024-01-01"
 */
function isFormatDifference(rawValue: unknown, correctedValue: unknown): boolean {
  const rawStr = String(rawValue ?? "");
  const correctedStr = String(correctedValue ?? "");

  if (rawStr === correctedStr) return false;

  // Numeric format difference: strip commas, yen signs, spaces
  const rawNumeric = rawStr.replace(/[,\s\u00a5\\\\]/g, "");
  const correctedNumeric = correctedStr.replace(/[,\s\u00a5\\\\]/g, "");
  if (rawNumeric === correctedNumeric && /^\d+\.?\d*$/.test(rawNumeric)) {
    return true;
  }

  // Date format difference: normalize separators
  const rawDate = rawStr.replace(/[\/\-\.]/g, "");
  const correctedDate = correctedStr.replace(/[\/\-\.]/g, "");
  if (rawDate === correctedDate && /^\d{6,8}$/.test(rawDate)) {
    return true;
  }

  return false;
}

/**
 * Compare previous and new data to produce a list of correction diffs.
 */
export function computeCorrectionDiffs(
  previousData: Record<string, unknown>,
  newData: Record<string, unknown>
): CorrectionDiff[] {
  const diffs: CorrectionDiff[] = [];

  // Check all keys in newData
  for (const [key, newVal] of Object.entries(newData)) {
    const prevVal = previousData[key];
    if (JSON.stringify(prevVal) !== JSON.stringify(newVal)) {
      diffs.push({
        field_key: key,
        raw_value: prevVal !== undefined && prevVal !== null ? String(prevVal) : null,
        corrected_value: newVal !== undefined && newVal !== null ? String(newVal) : null,
        correction_type: detectCorrectionType(prevVal, newVal),
      });
    }
  }

  // Check for keys removed (in previousData but not in newData)
  for (const key of Object.keys(previousData)) {
    if (!(key in newData)) {
      diffs.push({
        field_key: key,
        raw_value: previousData[key] !== undefined && previousData[key] !== null
          ? String(previousData[key])
          : null,
        corrected_value: null,
        correction_type: "extra_field",
      });
    }
  }

  return diffs;
}

/**
 * Build correction log entries ready for DB insertion.
 */
export function buildCorrectionLogs(params: {
  documentId: string;
  schemaId: string;
  userId: string;
  previousData: Record<string, unknown>;
  newData: Record<string, unknown>;
}): Array<{
  document_id: string;
  schema_id: string;
  field_key: string;
  raw_value: string | null;
  corrected_value: string | null;
  correction_type: CorrectionTypeValue;
  user_id: string;
}> {
  const diffs = computeCorrectionDiffs(params.previousData, params.newData);

  return diffs.map((diff) => ({
    document_id: params.documentId,
    schema_id: params.schemaId,
    field_key: diff.field_key,
    raw_value: diff.raw_value,
    corrected_value: diff.corrected_value,
    correction_type: diff.correction_type,
    user_id: params.userId,
  }));
}
