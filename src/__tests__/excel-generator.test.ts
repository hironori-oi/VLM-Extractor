import { describe, it, expect } from "vitest";
import * as XLSX from "xlsx";
import { generateExcelWorkbook } from "@/lib/export/excel-generator";
import type { ExtractionResult, ExtractionField } from "@/types";

function makeField(overrides: Partial<ExtractionField> & { field_key: string; display_name: string; group_type: "header" | "table" }): ExtractionField {
  return {
    id: "field-1",
    schema_id: "schema-1",
    data_type: "text",
    is_required: false,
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

function makeResult(overrides: Partial<ExtractionResult> = {}): ExtractionResult {
  return {
    id: "result-1",
    document_id: "doc-1",
    schema_id: "schema-1",
    batch_job_id: null,
    page_number: 1,
    model_used: "gpt-4o",
    stage: "stage1",
    extracted_data: {},
    corrected_data: null,
    confidence_scores: {},
    is_confirmed: false,
    processing_time_ms: 1000,
    token_usage: null,
    user_id: "user-1",
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("generateExcelWorkbook", () => {
  const headerField = makeField({
    id: "f1",
    field_key: "company_name",
    display_name: "Company Name",
    group_type: "header",
    sort_order: 0,
  });

  const tableField = makeField({
    id: "f2",
    field_key: "item_name",
    display_name: "Item Name",
    group_type: "table",
    sort_order: 1,
  });

  it("generates a single-mode workbook with header and table sheets", () => {
    const result = makeResult({
      extracted_data: {
        header: { company_name: "Acme Corp" },
        table: [
          { item_name: "Widget A" },
          { item_name: "Widget B" },
        ],
      },
    });

    const buffer = generateExcelWorkbook(
      { fields: [headerField, tableField], results: [result] },
      "single"
    );

    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.length).toBeGreaterThan(0);

    // Parse the workbook and verify structure
    const wb = XLSX.read(buffer, { type: "buffer" });
    expect(wb.SheetNames).toContain("Header");
    expect(wb.SheetNames).toContain("Table");

    // Verify header sheet
    const headerSheet = XLSX.utils.sheet_to_json<string[]>(wb.Sheets["Header"], { header: 1 });
    expect(headerSheet[0]).toEqual(["Company Name"]);
    expect(headerSheet[1]).toEqual(["Acme Corp"]);

    // Verify table sheet
    const tableSheet = XLSX.utils.sheet_to_json<string[]>(wb.Sheets["Table"], { header: 1 });
    expect(tableSheet[0]).toEqual(["Item Name"]);
    expect(tableSheet[1]).toEqual(["Widget A"]);
    expect(tableSheet[2]).toEqual(["Widget B"]);
  });

  it("generates a merged-mode workbook with document_id columns", () => {
    const result1 = makeResult({
      id: "r1",
      document_id: "doc-1",
      extracted_data: {
        header: { company_name: "Company A" },
        table: [{ item_name: "Item 1" }],
      },
    });
    const result2 = makeResult({
      id: "r2",
      document_id: "doc-2",
      extracted_data: {
        header: { company_name: "Company B" },
        table: [{ item_name: "Item 2" }],
      },
    });

    const buffer = generateExcelWorkbook(
      {
        fields: [headerField, tableField],
        results: [result1, result2],
        documentNames: { "doc-1": "file1.pdf", "doc-2": "file2.pdf" },
      },
      "merged"
    );

    const wb = XLSX.read(buffer, { type: "buffer" });
    expect(wb.SheetNames).toContain("Header");
    expect(wb.SheetNames).toContain("Table");

    const headerSheet = XLSX.utils.sheet_to_json<string[]>(wb.Sheets["Header"], { header: 1 });
    // First row is column headers
    expect(headerSheet[0]).toEqual(["document_id", "file_name", "Company Name"]);
    expect(headerSheet[1]).toEqual(["doc-1", "file1.pdf", "Company A"]);
    expect(headerSheet[2]).toEqual(["doc-2", "file2.pdf", "Company B"]);
  });

  it("generates a split-mode workbook with per-document sheets", () => {
    const result1 = makeResult({
      document_id: "doc-1",
      extracted_data: {
        header: { company_name: "Company A" },
      },
    });
    const result2 = makeResult({
      document_id: "doc-2",
      extracted_data: {
        header: { company_name: "Company B" },
      },
    });

    const buffer = generateExcelWorkbook(
      {
        fields: [headerField],
        results: [result1, result2],
        documentNames: { "doc-1": "invoice1.pdf", "doc-2": "invoice2.pdf" },
      },
      "split"
    );

    const wb = XLSX.read(buffer, { type: "buffer" });
    expect(wb.SheetNames.length).toBe(2);
    expect(wb.SheetNames[0]).toBe("invoice1_1");
    expect(wb.SheetNames[1]).toBe("invoice2_2");
  });

  it("handles { value, confidence } field structure", () => {
    const result = makeResult({
      extracted_data: {
        header: { company_name: { value: "Test Corp", confidence: 0.95 } },
      },
    });

    const buffer = generateExcelWorkbook(
      { fields: [headerField], results: [result] },
      "single"
    );

    const wb = XLSX.read(buffer, { type: "buffer" });
    const data = XLSX.utils.sheet_to_json<string[]>(wb.Sheets["Header"], { header: 1 });
    expect(data[1]).toEqual(["Test Corp"]);
  });

  it("uses corrected_data when available", () => {
    const result = makeResult({
      extracted_data: {
        header: { company_name: "Original" },
      },
      corrected_data: {
        header: { company_name: "Corrected" },
      },
    });

    const buffer = generateExcelWorkbook(
      { fields: [headerField], results: [result], useCorrectedData: true },
      "single"
    );

    const wb = XLSX.read(buffer, { type: "buffer" });
    const data = XLSX.utils.sheet_to_json<string[]>(wb.Sheets["Header"], { header: 1 });
    expect(data[1]).toEqual(["Corrected"]);
  });
});
