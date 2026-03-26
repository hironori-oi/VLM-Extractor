import { describe, it, expect } from "vitest";
import {
  calculateCompositeScore,
  calculateAllCompositeScores,
  validationToScore,
  masterMatchToScore,
} from "@/lib/extraction/confidence-scorer";
import type { ValidationResult } from "@/lib/extraction/validator";
import type { MatchResult } from "@/lib/extraction/master-matcher";

describe("validationToScore", () => {
  it("returns 1.0 for valid fields", () => {
    expect(validationToScore({ isValid: true, errors: [] })).toBe(1.0);
  });

  it("returns 0.3 for invalid fields", () => {
    expect(
      validationToScore({ isValid: false, errors: ["Invalid format"] })
    ).toBe(0.3);
  });
});

describe("masterMatchToScore", () => {
  it("returns 1.0 when matching is disabled", () => {
    expect(masterMatchToScore(null, false)).toBe(1.0);
  });

  it("returns 1.0 when match result is null but enabled", () => {
    expect(masterMatchToScore(null, true)).toBe(1.0);
  });

  it("returns 1.0 for matched status", () => {
    const result: MatchResult = {
      field_key: "company",
      original_value: "Acme",
      match_status: "matched",
      matched_record: { id: "1", value: "Acme Corp", similarity: 1.0 },
    };
    expect(masterMatchToScore(result, true)).toBe(1.0);
  });

  it("returns 0.6 for unmatched with candidates", () => {
    const result: MatchResult = {
      field_key: "company",
      original_value: "Acme",
      match_status: "unmatched",
      candidates: [{ id: "1", value: "Acme Corp", similarity: 0.7 }],
    };
    expect(masterMatchToScore(result, true)).toBe(0.6);
  });

  it("returns 0.2 for unmatched with no candidates", () => {
    const result: MatchResult = {
      field_key: "company",
      original_value: "XYZ",
      match_status: "unmatched",
    };
    expect(masterMatchToScore(result, true)).toBe(0.2);
  });

  it("returns 1.0 for skipped status", () => {
    const result: MatchResult = {
      field_key: "company",
      original_value: "",
      match_status: "skipped",
    };
    expect(masterMatchToScore(result, true)).toBe(1.0);
  });
});

describe("calculateCompositeScore", () => {
  it("calculates weighted average correctly for perfect scores", () => {
    const result = calculateCompositeScore({
      vlmConfidence: 1.0,
      validation: { isValid: true, errors: [] },
      masterMatch: null,
      masterMatchingEnabled: false,
    });

    // 1.0 * 0.6 + 1.0 * 0.2 + 1.0 * 0.2 = 1.0
    expect(result.score).toBeCloseTo(1.0, 2);
    expect(result.breakdown.vlm).toBe(1.0);
    expect(result.breakdown.validation).toBe(1.0);
    expect(result.breakdown.masterMatch).toBe(1.0);
  });

  it("calculates weighted average with mixed scores", () => {
    const result = calculateCompositeScore({
      vlmConfidence: 0.8,
      validation: { isValid: false, errors: ["Invalid"] },
      masterMatch: null,
      masterMatchingEnabled: false,
    });

    // 0.8 * 0.6 + 0.3 * 0.2 + 1.0 * 0.2 = 0.48 + 0.06 + 0.2 = 0.74
    expect(result.score).toBeCloseTo(0.74, 2);
  });

  it("calculates with master match unmatched (no candidates)", () => {
    const matchResult: MatchResult = {
      field_key: "company",
      original_value: "XYZ",
      match_status: "unmatched",
    };

    const result = calculateCompositeScore({
      vlmConfidence: 0.9,
      validation: { isValid: true, errors: [] },
      masterMatch: matchResult,
      masterMatchingEnabled: true,
    });

    // 0.9 * 0.6 + 1.0 * 0.2 + 0.2 * 0.2 = 0.54 + 0.2 + 0.04 = 0.78
    expect(result.score).toBeCloseTo(0.78, 2);
  });

  it("calculates with master match matched", () => {
    const matchResult: MatchResult = {
      field_key: "company",
      original_value: "Acme",
      match_status: "matched",
      matched_record: { id: "1", value: "Acme Corp", similarity: 1.0 },
    };

    const result = calculateCompositeScore({
      vlmConfidence: 0.9,
      validation: { isValid: true, errors: [] },
      masterMatch: matchResult,
      masterMatchingEnabled: true,
    });

    // 0.9 * 0.6 + 1.0 * 0.2 + 1.0 * 0.2 = 0.54 + 0.2 + 0.2 = 0.94
    expect(result.score).toBeCloseTo(0.94, 2);
  });

  it("clamps VLM confidence to [0, 1] range", () => {
    const result = calculateCompositeScore({
      vlmConfidence: 1.5,
      validation: { isValid: true, errors: [] },
      masterMatch: null,
      masterMatchingEnabled: false,
    });

    // Clamped to 1.0 * 0.6 + 1.0 * 0.2 + 1.0 * 0.2 = 1.0
    expect(result.score).toBeLessThanOrEqual(1.0);
  });

  it("handles zero VLM confidence", () => {
    const result = calculateCompositeScore({
      vlmConfidence: 0,
      validation: { isValid: true, errors: [] },
      masterMatch: null,
      masterMatchingEnabled: false,
    });

    // 0 * 0.6 + 1.0 * 0.2 + 1.0 * 0.2 = 0.4
    expect(result.score).toBeCloseTo(0.4, 2);
  });
});

describe("calculateAllCompositeScores", () => {
  it("calculates scores for multiple fields and flags review", () => {
    const fields = [
      {
        field_key: "company_name",
        vlmConfidence: 0.95,
        validation: { isValid: true, errors: [] } as ValidationResult,
        masterMatch: null,
        masterMatchingEnabled: false,
      },
      {
        field_key: "invoice_date",
        vlmConfidence: 0.3,
        validation: { isValid: false, errors: ["Invalid date"] } as ValidationResult,
        masterMatch: null,
        masterMatchingEnabled: false,
      },
    ];

    const results = calculateAllCompositeScores(fields, 0.7);

    expect(results.company_name.needsReview).toBe(false);
    expect(results.company_name.score).toBeGreaterThan(0.7);

    expect(results.invoice_date.needsReview).toBe(true);
    expect(results.invoice_date.score).toBeLessThan(0.7);
  });

  it("returns empty object for empty fields", () => {
    const results = calculateAllCompositeScores([], 0.7);
    expect(Object.keys(results)).toHaveLength(0);
  });
});
