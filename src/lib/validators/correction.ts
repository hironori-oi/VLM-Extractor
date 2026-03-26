import { z } from "zod";

export const correctionTypeSchema = z.enum([
  "wrong_value",
  "missing",
  "format_error",
  "extra_field",
]);

export type CorrectionTypeValue = z.infer<typeof correctionTypeSchema>;

export const correctionLogEntrySchema = z.object({
  document_id: z.string().uuid(),
  schema_id: z.string().uuid(),
  field_key: z.string().min(1),
  raw_value: z.string().nullable(),
  corrected_value: z.string().nullable(),
  correction_type: correctionTypeSchema,
  user_id: z.string().uuid(),
});

export type CorrectionLogEntry = z.infer<typeof correctionLogEntrySchema>;

export const correctionLogBatchSchema = z.object({
  logs: z.array(correctionLogEntrySchema).min(1),
});
