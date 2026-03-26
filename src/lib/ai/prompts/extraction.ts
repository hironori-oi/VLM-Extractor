import type { ExtractionField } from '@/types';
import { buildFewShotSection, type FewShotForPrompt } from './few-shot-injector';

/**
 * Build the extraction instruction prompt from field definitions.
 * Optionally includes dynamic few-shot examples.
 */
export function buildExtractionPrompt(
  fields: ExtractionField[],
  pageNumber?: number,
  fewShotExamples?: FewShotForPrompt[]
): string {
  const headerFields = fields.filter((f) => f.group_type === 'header');
  const tableFields = fields.filter((f) => f.group_type === 'table');

  let prompt = '以下の帳票から、指定されたフィールドの値を抽出してください。\n\n';

  if (pageNumber) {
    prompt += `対象ページ: ${pageNumber}ページ目\n\n`;
  }

  if (headerFields.length > 0) {
    prompt += '## ヘッダー項目（帳票上部の固定項目）\n\n';
    for (const field of headerFields) {
      prompt += `- **${field.display_name}** (key: \`${field.field_key}\`, type: ${field.data_type})`;
      if (field.description) {
        prompt += `: ${field.description}`;
      }
      if (field.is_required) {
        prompt += ' [必須]';
      }
      prompt += '\n';
    }
    prompt += '\n';
  }

  if (tableFields.length > 0) {
    prompt += '## テーブル項目（明細行の繰り返し項目）\n\n';
    prompt += '各行について以下の項目を抽出してください:\n\n';
    for (const field of tableFields) {
      prompt += `- **${field.display_name}** (key: \`${field.field_key}\`, type: ${field.data_type})`;
      if (field.description) {
        prompt += `: ${field.description}`;
      }
      if (field.is_required) {
        prompt += ' [必須]';
      }
      prompt += '\n';
    }
    prompt += '\n';
  }

  prompt += '## 出力形式\n\n';
  prompt += 'JSON形式で出力してください。各フィールドには `value` と `confidence` を含めてください。\n';

  if (headerFields.length > 0 && tableFields.length > 0) {
    prompt += '`header` にヘッダー項目、`table` に明細行の配列を格納してください。\n';
  } else if (tableFields.length > 0) {
    prompt += '`table` に明細行の配列を格納してください。\n';
  } else {
    prompt += '`header` にヘッダー項目を格納してください。\n';
  }

  // Inject dynamic few-shot examples if available
  if (fewShotExamples && fewShotExamples.length > 0) {
    prompt += buildFewShotSection(fewShotExamples);
  }

  return prompt;
}

/**
 * Build extraction prompt for text-based PDF (no VLM needed).
 * Includes the extracted text directly in the prompt.
 */
export function buildTextExtractionPrompt(
  fields: ExtractionField[],
  pageTexts: { pageNumber: number; text: string }[],
  fewShotExamples?: FewShotForPrompt[]
): string {
  let prompt = buildExtractionPrompt(fields, undefined, fewShotExamples);

  prompt += '\n## 帳票テキスト\n\n';
  for (const page of pageTexts) {
    prompt += `--- ページ ${page.pageNumber} ---\n`;
    prompt += page.text + '\n\n';
  }

  return prompt;
}
