import { describe, it, expect } from "vitest";
import { parseCoTResponse, extractCoTStages } from "@/lib/ai/cot-parser";

describe("parseCoTResponse", () => {
  it("parses a valid CoT response with thinking and result", () => {
    const output = {
      thinking: "[帳票種類判定] 請求書です。\n[フィールド抽出] 会社名は明確に読み取れました。",
      result: {
        company_name: { value: "Acme Corp", confidence: 0.95 },
        invoice_date: { value: "2024-01-15", confidence: 0.88 },
      },
    };

    const parsed = parseCoTResponse(output);

    expect(parsed.thinking).toContain("帳票種類判定");
    expect(parsed.result.company_name.value).toBe("Acme Corp");
    expect(parsed.result.company_name.confidence).toBe(0.95);
    expect(parsed.result.invoice_date.value).toBe("2024-01-15");
    expect(parsed.result.invoice_date.confidence).toBe(0.88);
  });

  it("handles null output gracefully", () => {
    const parsed = parseCoTResponse(null);
    expect(parsed.thinking).toBe("");
    expect(parsed.result).toEqual({});
  });

  it("handles undefined output gracefully", () => {
    const parsed = parseCoTResponse(undefined);
    expect(parsed.thinking).toBe("");
    expect(parsed.result).toEqual({});
  });

  it("handles empty object", () => {
    const parsed = parseCoTResponse({});
    expect(parsed.thinking).toBe("");
    expect(parsed.result).toEqual({});
  });

  it("handles non-object output", () => {
    const parsed = parseCoTResponse("not an object");
    expect(parsed.thinking).toBe("");
    expect(parsed.result).toEqual({});
  });

  it("handles missing thinking field", () => {
    const output = {
      result: {
        company_name: { value: "Acme", confidence: 0.9 },
      },
    };

    const parsed = parseCoTResponse(output);
    expect(parsed.thinking).toBe("");
    expect(parsed.result.company_name.value).toBe("Acme");
  });

  it("handles missing result field", () => {
    const output = {
      thinking: "Some thinking...",
    };

    const parsed = parseCoTResponse(output);
    expect(parsed.thinking).toBe("Some thinking...");
    expect(parsed.result).toEqual({});
  });

  it("handles result with null values", () => {
    const output = {
      thinking: "analysis",
      result: {
        company_name: { value: null, confidence: 0.3 },
      },
    };

    const parsed = parseCoTResponse(output);
    expect(parsed.result.company_name.value).toBeNull();
    expect(parsed.result.company_name.confidence).toBe(0.3);
  });

  it("handles result with numeric values", () => {
    const output = {
      thinking: "analysis",
      result: {
        total_amount: { value: 12345, confidence: 0.9 },
      },
    };

    const parsed = parseCoTResponse(output);
    expect(parsed.result.total_amount.value).toBe(12345);
  });

  it("clamps confidence to [0, 1]", () => {
    const output = {
      thinking: "",
      result: {
        field1: { value: "test", confidence: 1.5 },
        field2: { value: "test", confidence: -0.3 },
      },
    };

    const parsed = parseCoTResponse(output);
    expect(parsed.result.field1.confidence).toBe(1.0);
    expect(parsed.result.field2.confidence).toBe(0);
  });

  it("handles missing confidence in result field", () => {
    const output = {
      thinking: "",
      result: {
        field1: { value: "test" },
      },
    };

    const parsed = parseCoTResponse(output);
    expect(parsed.result.field1.confidence).toBe(0);
  });

  it("handles array result (invalid) gracefully", () => {
    const output = {
      thinking: "test",
      result: [{ value: "test", confidence: 0.9 }],
    };

    const parsed = parseCoTResponse(output);
    expect(parsed.result).toEqual({});
  });
});

describe("extractCoTStages", () => {
  it("extracts all 4 stages from well-formatted thinking", () => {
    const thinking = `[帳票種類判定] この帳票は請求書です。
[レイアウト分析] ヘッダーに会社名と日付があります。
[フィールド抽出] 会社名: Acme Corp、日付: 2024-01-15
[整合性チェック] 金額の合計が一致しています。`;

    const stages = extractCoTStages(thinking);

    expect(stages.documentType).toContain("帳票種類判定");
    expect(stages.documentType).toContain("請求書");
    expect(stages.layoutAnalysis).toContain("レイアウト分析");
    expect(stages.fieldExtraction).toContain("フィールド抽出");
    expect(stages.consistencyCheck).toContain("整合性チェック");
  });

  it("handles empty thinking", () => {
    const stages = extractCoTStages("");
    expect(stages.documentType).toBe("");
    expect(stages.layoutAnalysis).toBe("");
    expect(stages.fieldExtraction).toBe("");
    expect(stages.consistencyCheck).toBe("");
  });

  it("handles thinking without markers", () => {
    const thinking = "This is just a plain text response with no stage markers.";
    const stages = extractCoTStages(thinking);

    // Everything goes to documentType as fallback
    expect(stages.documentType).toBe(thinking);
    expect(stages.layoutAnalysis).toBe("");
    expect(stages.fieldExtraction).toBe("");
    expect(stages.consistencyCheck).toBe("");
  });

  it("handles partial markers", () => {
    const thinking = `[帳票種類判定] 請求書
[フィールド抽出] 会社名: Acme`;

    const stages = extractCoTStages(thinking);

    expect(stages.documentType).toContain("請求書");
    expect(stages.fieldExtraction).toContain("Acme");
    expect(stages.layoutAnalysis).toBe("");
    expect(stages.consistencyCheck).toBe("");
  });

  it("handles Step N format markers", () => {
    const thinking = `ステップ1 これは請求書です。
ステップ2 ヘッダー領域に情報があります。
ステップ3 会社名を抽出しました。
ステップ4 整合性は問題ありません。`;

    const stages = extractCoTStages(thinking);

    expect(stages.documentType).toContain("請求書");
    expect(stages.layoutAnalysis).toContain("ヘッダー");
    expect(stages.fieldExtraction).toContain("会社名");
    expect(stages.consistencyCheck).toContain("整合性");
  });
});
