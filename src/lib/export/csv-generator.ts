import Papa from 'papaparse';
import type { ExtractionResult, ExtractionField } from '@/types';

export interface CsvGeneratorOptions {
  fields: ExtractionField[];
  results: ExtractionResult[];
  useCorrectedData?: boolean;
}

/**
 * Generate CSV content from extraction results.
 *
 * - Uses corrected_data if available, otherwise extracted_data.
 * - Header row uses field display_name values.
 * - Handles both header and table group types.
 */
export function generateCsv(options: CsvGeneratorOptions): string {
  const { fields, results, useCorrectedData = true } = options;

  // Sort fields by sort_order
  const sortedFields = [...fields].sort((a, b) => a.sort_order - b.sort_order);

  // Build header row
  const headerRow = [
    'document_id',
    'page_number',
    ...sortedFields.map((f) => f.display_name),
  ];

  // Build data rows
  const dataRows: string[][] = [];

  for (const result of results) {
    // Use corrected_data if available and requested, otherwise extracted_data
    const data =
      useCorrectedData && result.corrected_data
        ? result.corrected_data
        : result.extracted_data;

    // Check if data has table rows
    const tableData = data?.table as Array<Record<string, unknown>> | undefined;
    const headerData = data?.header as Record<string, unknown> | undefined;

    if (tableData && Array.isArray(tableData) && tableData.length > 0) {
      // Multiple rows from table data
      for (const tableRow of tableData) {
        const row: string[] = [
          result.document_id,
          String(result.page_number),
        ];

        for (const field of sortedFields) {
          if (field.group_type === 'header' && headerData) {
            row.push(extractFieldValue(headerData, field.field_key));
          } else if (field.group_type === 'table') {
            row.push(extractFieldValue(tableRow, field.field_key));
          } else {
            row.push('');
          }
        }

        dataRows.push(row);
      }
    } else {
      // Single row (header-only or flat data)
      const flatData = headerData ?? data;
      const row: string[] = [
        result.document_id,
        String(result.page_number),
      ];

      for (const field of sortedFields) {
        row.push(extractFieldValue(flatData as Record<string, unknown>, field.field_key));
      }

      dataRows.push(row);
    }
  }

  // Use papaparse to generate CSV
  return Papa.unparse({
    fields: headerRow,
    data: dataRows,
  });
}

/**
 * Extract a field value from data, handling nested { value, confidence } objects.
 */
function extractFieldValue(
  data: Record<string, unknown> | undefined | null,
  fieldKey: string
): string {
  if (!data) return '';

  const fieldData = data[fieldKey];

  if (fieldData === null || fieldData === undefined) return '';

  // Handle { value, confidence } structure
  if (
    typeof fieldData === 'object' &&
    fieldData !== null &&
    'value' in fieldData
  ) {
    const val = (fieldData as { value: unknown }).value;
    return val === null || val === undefined ? '' : String(val);
  }

  return String(fieldData);
}
