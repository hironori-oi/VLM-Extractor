/**
 * Excel workbook generator using xlsx (SheetJS).
 * Supports single result export and batch export (merged/split modes).
 */

import * as XLSX from "xlsx";
import type { ExtractionResult, ExtractionField } from "@/types";

export interface ExcelGeneratorOptions {
  fields: ExtractionField[];
  results: ExtractionResult[];
  useCorrectedData?: boolean;
  /** For batch export: document names keyed by document_id */
  documentNames?: Record<string, string>;
}

export type ExcelExportMode = "single" | "merged" | "split";

/**
 * Generate an Excel workbook buffer from extraction results.
 */
export function generateExcelWorkbook(
  options: ExcelGeneratorOptions,
  mode: ExcelExportMode = "single"
): Buffer {
  const wb = XLSX.utils.book_new();

  switch (mode) {
    case "single":
      buildSingleSheets(wb, options);
      break;
    case "merged":
      buildMergedSheets(wb, options);
      break;
    case "split":
      buildSplitSheets(wb, options);
      break;
  }

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  return Buffer.from(buffer);
}

/**
 * Single export: Sheet 1 = header items (1 row), Sheet 2 = table items (N rows).
 */
function buildSingleSheets(
  wb: XLSX.WorkBook,
  options: ExcelGeneratorOptions
): void {
  const { fields, results, useCorrectedData = true } = options;
  const sortedFields = [...fields].sort((a, b) => a.sort_order - b.sort_order);

  const headerFields = sortedFields.filter((f) => f.group_type === "header");
  const tableFields = sortedFields.filter((f) => f.group_type === "table");

  // Sheet 1: Header items
  if (headerFields.length > 0) {
    const headerColumns = headerFields.map((f) => f.display_name);
    const headerRows: unknown[][] = [];

    for (const result of results) {
      const data = getResultData(result, useCorrectedData);
      const headerData = (data?.header as Record<string, unknown>) ?? data;
      const row = headerFields.map((f) =>
        extractValue(headerData, f.field_key)
      );
      headerRows.push(row);
    }

    const ws = XLSX.utils.aoa_to_sheet([headerColumns, ...headerRows]);
    XLSX.utils.book_append_sheet(wb, ws, "Header");
  }

  // Sheet 2: Table items
  if (tableFields.length > 0) {
    const tableColumns = tableFields.map((f) => f.display_name);
    const tableRows: unknown[][] = [];

    for (const result of results) {
      const data = getResultData(result, useCorrectedData);
      const tableData = data?.table as Array<Record<string, unknown>> | undefined;

      if (tableData && Array.isArray(tableData)) {
        for (const tableRow of tableData) {
          const row = tableFields.map((f) =>
            extractValue(tableRow, f.field_key)
          );
          tableRows.push(row);
        }
      }
    }

    const ws = XLSX.utils.aoa_to_sheet([tableColumns, ...tableRows]);
    XLSX.utils.book_append_sheet(wb, ws, "Table");
  }

  // If no header or table fields, create a flat sheet
  if (headerFields.length === 0 && tableFields.length === 0) {
    const columns = sortedFields.map((f) => f.display_name);
    const rows: unknown[][] = [];

    for (const result of results) {
      const data = getResultData(result, useCorrectedData);
      const row = sortedFields.map((f) =>
        extractValue(data as Record<string, unknown>, f.field_key)
      );
      rows.push(row);
    }

    const ws = XLSX.utils.aoa_to_sheet([columns, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, "Data");
  }
}

/**
 * Merged batch export:
 * Sheet 1 = all documents' header items (1 row per document, with document_id column)
 * Sheet 2 = all documents' table items (with document_id column)
 */
function buildMergedSheets(
  wb: XLSX.WorkBook,
  options: ExcelGeneratorOptions
): void {
  const { fields, results, useCorrectedData = true, documentNames } = options;
  const sortedFields = [...fields].sort((a, b) => a.sort_order - b.sort_order);

  const headerFields = sortedFields.filter((f) => f.group_type === "header");
  const tableFields = sortedFields.filter((f) => f.group_type === "table");

  // Sheet 1: Headers (all documents)
  if (headerFields.length > 0) {
    const columns = [
      "document_id",
      "file_name",
      ...headerFields.map((f) => f.display_name),
    ];
    const rows: unknown[][] = [];

    for (const result of results) {
      const data = getResultData(result, useCorrectedData);
      const headerData = (data?.header as Record<string, unknown>) ?? data;
      const fileName = documentNames?.[result.document_id] ?? "";
      const row = [
        result.document_id,
        fileName,
        ...headerFields.map((f) => extractValue(headerData, f.field_key)),
      ];
      rows.push(row);
    }

    const ws = XLSX.utils.aoa_to_sheet([columns, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, "Header");
  }

  // Sheet 2: Tables (all documents)
  if (tableFields.length > 0) {
    const columns = [
      "document_id",
      "file_name",
      ...tableFields.map((f) => f.display_name),
    ];
    const rows: unknown[][] = [];

    for (const result of results) {
      const data = getResultData(result, useCorrectedData);
      const tableData = data?.table as Array<Record<string, unknown>> | undefined;
      const fileName = documentNames?.[result.document_id] ?? "";

      if (tableData && Array.isArray(tableData)) {
        for (const tableRow of tableData) {
          const row = [
            result.document_id,
            fileName,
            ...tableFields.map((f) => extractValue(tableRow, f.field_key)),
          ];
          rows.push(row);
        }
      }
    }

    const ws = XLSX.utils.aoa_to_sheet([columns, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, "Table");
  }
}

/**
 * Split batch export: each document gets its own sheet.
 */
function buildSplitSheets(
  wb: XLSX.WorkBook,
  options: ExcelGeneratorOptions
): void {
  const { fields, results, useCorrectedData = true, documentNames } = options;
  const sortedFields = [...fields].sort((a, b) => a.sort_order - b.sort_order);

  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    const data = getResultData(result, useCorrectedData);
    const sheetName = truncateSheetName(
      documentNames?.[result.document_id] ?? `Doc_${i + 1}`,
      i
    );

    const headerFields = sortedFields.filter((f) => f.group_type === "header");
    const tableFields = sortedFields.filter((f) => f.group_type === "table");

    const allRows: unknown[][] = [];

    // Header section
    if (headerFields.length > 0) {
      const headerData = (data?.header as Record<string, unknown>) ?? data;
      allRows.push(headerFields.map((f) => f.display_name));
      allRows.push(
        headerFields.map((f) => extractValue(headerData, f.field_key))
      );
      allRows.push([]); // Empty row separator
    }

    // Table section
    if (tableFields.length > 0) {
      const tableData = data?.table as Array<Record<string, unknown>> | undefined;
      allRows.push(tableFields.map((f) => f.display_name));

      if (tableData && Array.isArray(tableData)) {
        for (const tableRow of tableData) {
          allRows.push(
            tableFields.map((f) => extractValue(tableRow, f.field_key))
          );
        }
      }
    }

    const ws = XLSX.utils.aoa_to_sheet(allRows);
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  }
}

// --- Helpers ---

function getResultData(
  result: ExtractionResult,
  useCorrectedData: boolean
): Record<string, unknown> {
  return (
    useCorrectedData && result.corrected_data
      ? result.corrected_data
      : result.extracted_data
  ) as Record<string, unknown>;
}

function extractValue(
  data: Record<string, unknown> | undefined | null,
  fieldKey: string
): unknown {
  if (!data) return "";
  const fieldData = data[fieldKey];
  if (fieldData === null || fieldData === undefined) return "";

  // Handle { value, confidence } structure
  if (
    typeof fieldData === "object" &&
    fieldData !== null &&
    "value" in fieldData
  ) {
    const val = (fieldData as { value: unknown }).value;
    return val ?? "";
  }

  return fieldData;
}

/**
 * Excel sheet names have a 31-character limit and cannot contain certain characters.
 */
function truncateSheetName(name: string, index: number): string {
  // Remove invalid characters
  let clean = name.replace(/[\\/*?[\]:]/g, "_");
  // Remove extension
  clean = clean.replace(/\.pdf$/i, "");
  // Truncate
  const maxLen = 28;
  if (clean.length > maxLen) {
    clean = clean.substring(0, maxLen);
  }
  return `${clean}_${index + 1}`;
}
