import { z } from 'zod';
import type { ExtractionField, DataType } from '@/types';

/**
 * Map DataType to a Zod schema for the "value" field.
 */
function zodTypeForDataType(dataType: DataType) {
  switch (dataType) {
    case 'number':
    case 'amount':
      return z.number().nullable();
    case 'date':
      return z.string().nullable().describe('YYYY-MM-DD format');
    case 'phone':
      return z.string().nullable().describe('XXX-XXXX-XXXX format');
    case 'postal_code':
      return z.string().nullable().describe('XXX-XXXX format');
    case 'email':
      return z.string().nullable().describe('Email address');
    case 'choice':
      return z.string().nullable();
    case 'text':
    default:
      return z.string().nullable();
  }
}

/**
 * Build a single field schema: { value, confidence }.
 */
function buildFieldSchema(field: ExtractionField) {
  return z.object({
    value: zodTypeForDataType(field.data_type),
    confidence: z.number().min(0).max(1).describe('Confidence score 0.0-1.0'),
  });
}

/**
 * Build a Zod schema from extraction field definitions.
 *
 * Header fields become top-level object properties.
 * Table fields become an array of row objects.
 *
 * Returns: z.object({
 *   header: z.object({ [field_key]: { value, confidence } }),
 *   table: z.array(z.object({ [field_key]: { value, confidence } }))
 * })
 */
export function buildExtractionSchema(fields: ExtractionField[]) {
  const headerFields = fields.filter((f) => f.group_type === 'header');
  const tableFields = fields.filter((f) => f.group_type === 'table');

  const headerShape: Record<string, z.ZodType> = {};
  for (const field of headerFields) {
    headerShape[field.field_key] = buildFieldSchema(field);
  }

  const tableRowShape: Record<string, z.ZodType> = {};
  for (const field of tableFields) {
    tableRowShape[field.field_key] = buildFieldSchema(field);
  }

  const schemaShape: Record<string, z.ZodType> = {};

  if (Object.keys(headerShape).length > 0) {
    schemaShape['header'] = z.object(headerShape);
  }

  if (Object.keys(tableRowShape).length > 0) {
    schemaShape['table'] = z.array(z.object(tableRowShape));
  }

  return z.object(schemaShape);
}

/**
 * Build a flat Zod schema (all fields as top-level, no header/table grouping).
 * Useful for simple extraction without table rows.
 */
export function buildFlatExtractionSchema(fields: ExtractionField[]) {
  const shape: Record<string, z.ZodType> = {};
  for (const field of fields) {
    shape[field.field_key] = buildFieldSchema(field);
  }
  return z.object(shape);
}
