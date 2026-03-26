import { describe, it, expect, vi } from "vitest";
import {
  identifyLowConfidenceFields,
  mergeStageResults,
} from "@/lib/ai/cascade-extractor";
import type { ExtractionField } from "@/types";
import type { Stage2Result } from "@/types/cascade";

// Minimal field factory
function makeField(key: string, overrides?: Partial<ExtractionField>): ExtractionField {
  return {
    id: `field-${key}`,
    schema_id: "schema-1",
    field_key: key,
    display_name: key,
    data_type: "text",
    is_required: false,
    group_type: "header",
    validation_rules: null,
    description: null,
    sort_order: 0,
    master_matching_enabled: false,
    master_dataset_id: null,
    master_match_type: "exact",
    created_at: "2024-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("identifyLowConfidenceFields", () => {
  const fields = [
    makeField("company_name"),
    makeField("invoice_date"),
    makeField("total_amount"),
  ];

  it("returns empty array when all fields are above threshold", () => {
    const flatData = {
      company_name: { value: "Acme", confidence: 0.95 },
      invoice_date: { value: "2024-01-15", confidence: 0.9 },
      total_amount: { value: 10000, confidence: 0.85 },
    };

    const result = identifyLowConfidenceFields(flatData, fields, 0.8);
    expect(result).toEqual([]);
  });

  it("returns fields below threshold", () => {
    const flatData = {
      company_name: { value: "Acme", confidence: 0.95 },
      invoice_date: { value: "2024-01-15", confidence: 0.6 },
      total_amount: { value: 10000, confidence: 0.5 },
    };

    const result = identifyLowConfidenceFields(flatData, fields, 0.8);
    expect(result).toEqual(["invoice_date", "total_amount"]);
  });

  it("includes missing fields as low confidence", () => {
    const flatData = {
      company_name: { value: "Acme", confidence: 0.95 },
      // invoice_date is missing
      total_amount: { value: 10000, confidence: 0.9 },
    };

    const result = identifyLowConfidenceFields(flatData, fields, 0.8);
    expect(result).toEqual(["invoice_date"]);
  });

  it("returns all fields when all are below threshold", () => {
    const flatData = {
      company_name: { value: "Acme", confidence: 0.3 },
      invoice_date: { value: null, confidence: 0.2 },
      total_amount: { value: 10000, confidence: 0.1 },
    };

    const result = identifyLowConfidenceFields(flatData, fields, 0.8);
    expect(result).toEqual(["company_name", "invoice_date", "total_amount"]);
  });

  it("treats fields at exactly the threshold as passing", () => {
    const flatData = {
      company_name: { value: "Acme", confidence: 0.8 },
      invoice_date: { value: "2024-01-15", confidence: 0.8 },
      total_amount: { value: 10000, confidence: 0.8 },
    };

    const result = identifyLowConfidenceFields(flatData, fields, 0.8);
    expect(result).toEqual([]);
  });
});

describe("mergeStageResults", () => {
  const stage1FlatData = {
    company_name: { value: "Acme", confidence: 0.95 },
    invoice_date: { value: "2024-01-15", confidence: 0.5 },
    total_amount: { value: 10000, confidence: 0.4 },
  };

  it("returns Stage 1 data only when Stage 2 is null (all high confidence)", () => {
    const result = mergeStageResults(
      stage1FlatData,
      null,
      [],
      "gpt-4o-mini",
      { inputTokens: 100, outputTokens: 50 }
    );

    expect(result.stage2Executed).toBe(false);
    expect(result.stage2Usage).toBeNull();
    expect(result.thinking).toBeNull();
    expect(result.mergedData.company_name.value).toBe("Acme");
    expect(result.mergedData.invoice_date.value).toBe("2024-01-15");
    expect(result.fieldStages.company_name).toBe("stage1");
    expect(result.fieldStages.invoice_date).toBe("stage1");
  });

  it("overwrites low-confidence fields with Stage 2 results", () => {
    const stage2Result: Stage2Result = {
      reExtractedData: {
        invoice_date: { value: "2024-01-20", confidence: 0.9 },
        total_amount: { value: 15000, confidence: 0.85 },
      },
      thinking: "Stage 2 thinking process...",
      usage: { inputTokens: 200, outputTokens: 100 },
      modelId: "gpt-4o",
    };

    const result = mergeStageResults(
      stage1FlatData,
      stage2Result,
      ["invoice_date", "total_amount"],
      "gpt-4o-mini",
      { inputTokens: 100, outputTokens: 50 }
    );

    expect(result.stage2Executed).toBe(true);
    expect(result.thinking).toBe("Stage 2 thinking process...");

    // High-confidence field remains from Stage 1
    expect(result.mergedData.company_name.value).toBe("Acme");
    expect(result.mergedData.company_name.confidence).toBe(0.95);
    expect(result.fieldStages.company_name).toBe("stage1");

    // Low-confidence fields overwritten by Stage 2
    expect(result.mergedData.invoice_date.value).toBe("2024-01-20");
    expect(result.mergedData.invoice_date.confidence).toBe(0.9);
    expect(result.fieldStages.invoice_date).toBe("stage2");

    expect(result.mergedData.total_amount.value).toBe(15000);
    expect(result.mergedData.total_amount.confidence).toBe(0.85);
    expect(result.fieldStages.total_amount).toBe("stage2");

    // Usage tracking
    expect(result.stage1Usage.inputTokens).toBe(100);
    expect(result.stage2Usage?.inputTokens).toBe(200);
    expect(result.stage2Usage?.modelId).toBe("gpt-4o");
  });

  it("keeps Stage 1 value if Stage 2 does not provide a result for a field", () => {
    const stage2Result: Stage2Result = {
      reExtractedData: {
        // Only re-extracted invoice_date, not total_amount
        invoice_date: { value: "2024-01-20", confidence: 0.9 },
      },
      thinking: "Partial re-extraction",
      usage: { inputTokens: 150, outputTokens: 80 },
      modelId: "gpt-4o",
    };

    const result = mergeStageResults(
      stage1FlatData,
      stage2Result,
      ["invoice_date", "total_amount"],
      "gpt-4o-mini",
      { inputTokens: 100, outputTokens: 50 }
    );

    // invoice_date overwritten
    expect(result.mergedData.invoice_date.value).toBe("2024-01-20");
    expect(result.fieldStages.invoice_date).toBe("stage2");

    // total_amount kept from Stage 1 (Stage 2 didn't provide it)
    expect(result.mergedData.total_amount.value).toBe(10000);
    expect(result.fieldStages.total_amount).toBe("stage1");
  });
});
