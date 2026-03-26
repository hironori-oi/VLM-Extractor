import { describe, it, expect } from "vitest";
import {
  detectFrequentPatterns,
  generateImprovements,
  analyzeCorrections,
} from "@/lib/feedback/prompt-improvement-analyzer";
import type { CorrectionType } from "@/types";

function makeLogs(
  fieldKey: string,
  correctionType: CorrectionType,
  count: number,
  rawValue: string | null = "raw",
  correctedValue: string | null = "corrected"
) {
  return Array.from({ length: count }, () => ({
    field_key: fieldKey,
    correction_type: correctionType,
    raw_value: rawValue,
    corrected_value: correctedValue,
  }));
}

describe("detectFrequentPatterns", () => {
  it("returns empty array when no logs provided", () => {
    expect(detectFrequentPatterns([])).toEqual([]);
  });

  it("returns empty array when no pattern reaches threshold", () => {
    const logs = makeLogs("amount", "format_error", 4);
    expect(detectFrequentPatterns(logs)).toEqual([]);
  });

  it("detects pattern when threshold (5) is reached", () => {
    const logs = makeLogs("amount", "format_error", 5);
    const patterns = detectFrequentPatterns(logs);
    expect(patterns).toHaveLength(1);
    expect(patterns[0].field_key).toBe("amount");
    expect(patterns[0].correction_type).toBe("format_error");
    expect(patterns[0].count).toBe(5);
  });

  it("detects multiple patterns from mixed logs", () => {
    const logs = [
      ...makeLogs("amount", "format_error", 7, "1,000", "1000"),
      ...makeLogs("company_name", "wrong_value", 6, "ABC", "ABC Inc."),
      ...makeLogs("date", "format_error", 3), // Below threshold
    ];

    const patterns = detectFrequentPatterns(logs);
    expect(patterns).toHaveLength(2);
    // Sorted by count descending
    expect(patterns[0].field_key).toBe("amount");
    expect(patterns[0].count).toBe(7);
    expect(patterns[1].field_key).toBe("company_name");
    expect(patterns[1].count).toBe(6);
  });

  it("separates patterns by field_key + correction_type", () => {
    const logs = [
      ...makeLogs("amount", "format_error", 5),
      ...makeLogs("amount", "wrong_value", 5),
    ];

    const patterns = detectFrequentPatterns(logs);
    expect(patterns).toHaveLength(2);
  });

  it("stores up to 3 examples per pattern", () => {
    const logs = makeLogs("amount", "format_error", 10);
    const patterns = detectFrequentPatterns(logs);
    expect(patterns[0].examples).toHaveLength(3);
  });
});

describe("generateImprovements", () => {
  it("generates improvement for format_error pattern", () => {
    const patterns = [
      {
        field_key: "amount",
        correction_type: "format_error" as CorrectionType,
        count: 7,
        examples: [
          { raw_value: "1,000", corrected_value: "1000" },
        ],
      },
    ];

    const improvements = generateImprovements(patterns);
    expect(improvements).toHaveLength(1);
    expect(improvements[0].field_key).toBe("amount");
    expect(improvements[0].suggestion).toContain("amount");
    expect(improvements[0].suggestion).toContain("フォーマット");
    expect(improvements[0].status).toBe("pending");
  });

  it("generates improvement for wrong_value pattern", () => {
    const patterns = [
      {
        field_key: "company_name",
        correction_type: "wrong_value" as CorrectionType,
        count: 5,
        examples: [{ raw_value: "ABC", corrected_value: "ABC Inc." }],
      },
    ];

    const improvements = generateImprovements(patterns);
    expect(improvements[0].suggestion).toContain("company_name");
    expect(improvements[0].detail).toContain("5回");
  });

  it("generates improvement for missing pattern", () => {
    const patterns = [
      {
        field_key: "tax_amount",
        correction_type: "missing" as CorrectionType,
        count: 8,
        examples: [{ raw_value: null, corrected_value: "800" }],
      },
    ];

    const improvements = generateImprovements(patterns);
    expect(improvements[0].suggestion).toContain("tax_amount");
    expect(improvements[0].detail).toContain("8回");
  });

  it("generates improvement for extra_field pattern", () => {
    const patterns = [
      {
        field_key: "notes",
        correction_type: "extra_field" as CorrectionType,
        count: 6,
        examples: [{ raw_value: "something", corrected_value: null }],
      },
    ];

    const improvements = generateImprovements(patterns);
    expect(improvements[0].suggestion).toContain("notes");
  });
});

describe("analyzeCorrections (full pipeline)", () => {
  it("returns empty when no frequent patterns", () => {
    const logs = makeLogs("x", "wrong_value", 2);
    expect(analyzeCorrections(logs)).toEqual([]);
  });

  it("returns improvements for frequent patterns", () => {
    const logs = [
      ...makeLogs("amount", "format_error", 10, "1,000", "1000"),
      ...makeLogs("name", "wrong_value", 7, "old", "new"),
      ...makeLogs("date", "format_error", 2), // Below threshold
    ];

    const improvements = analyzeCorrections(logs);
    expect(improvements).toHaveLength(2);
    expect(improvements[0].occurrence_count).toBe(10);
    expect(improvements[1].occurrence_count).toBe(7);
  });

  it("each improvement has required fields", () => {
    const logs = makeLogs("total", "format_error", 5);
    const improvements = analyzeCorrections(logs);
    expect(improvements[0]).toMatchObject({
      id: expect.any(String),
      field_key: "total",
      correction_type: "format_error",
      occurrence_count: 5,
      suggestion: expect.any(String),
      detail: expect.any(String),
      status: "pending",
    });
    expect(improvements[0].examples.length).toBeGreaterThan(0);
  });
});
