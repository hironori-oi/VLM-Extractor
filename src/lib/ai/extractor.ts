import { generateText, Output } from 'ai';
import type { ExtractionField } from '@/types';
import { getAiModel } from './provider';
import { buildExtractionSchema } from './schema-to-zod';
import { EXTRACTION_SYSTEM_PROMPT } from './prompts/system';
import {
  buildExtractionPrompt,
  buildTextExtractionPrompt,
} from './prompts/extraction';
import type { FewShotForPrompt } from './prompts/few-shot-injector';

export interface ExtractionOutput {
  header?: Record<string, { value: string | number | null; confidence: number }>;
  table?: Array<Record<string, { value: string | number | null; confidence: number }>>;
}

export interface ExtractorResult {
  data: ExtractionOutput;
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
  modelId: string;
}

/**
 * Extract structured data from a PDF using VLM (Vision Language Model).
 * Sends the PDF as base64 to the model along with extraction instructions.
 */
export async function extractFromPdf(params: {
  pdfBase64: string;
  fields: ExtractionField[];
  modelConfig: {
    provider: string;
    modelId: string;
    apiKey?: string;
    baseUrl?: string;
  };
  pageNumber?: number;
  fewShotExamples?: FewShotForPrompt[];
}): Promise<ExtractorResult> {
  const { pdfBase64, fields, modelConfig, pageNumber, fewShotExamples } = params;

  const model = await getAiModel(
    modelConfig.provider as 'openai' | 'anthropic' | 'google' | 'ollama',
    modelConfig.modelId,
    modelConfig.apiKey,
    modelConfig.baseUrl
  );

  const schema = buildExtractionSchema(fields);
  const extractionPrompt = buildExtractionPrompt(fields, pageNumber, fewShotExamples);

  const result = await generateText({
    model,
    system: EXTRACTION_SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'file',
            data: pdfBase64,
            mediaType: 'application/pdf',
          },
          {
            type: 'text',
            text: extractionPrompt,
          },
        ],
      },
    ],
    output: Output.object({ schema }),
  });

  return {
    data: result.output as ExtractionOutput,
    usage: {
      inputTokens: result.usage.inputTokens ?? 0,
      outputTokens: result.usage.outputTokens ?? 0,
    },
    modelId: result.response.modelId,
  };
}

/**
 * Extract structured data from text content (no vision needed).
 * Used for text-based PDFs where text has been extracted via pdfjs-dist.
 */
export async function extractFromText(params: {
  pageTexts: { pageNumber: number; text: string }[];
  fields: ExtractionField[];
  modelConfig: {
    provider: string;
    modelId: string;
    apiKey?: string;
    baseUrl?: string;
  };
  fewShotExamples?: FewShotForPrompt[];
}): Promise<ExtractorResult> {
  const { pageTexts, fields, modelConfig, fewShotExamples } = params;

  const model = await getAiModel(
    modelConfig.provider as 'openai' | 'anthropic' | 'google' | 'ollama',
    modelConfig.modelId,
    modelConfig.apiKey,
    modelConfig.baseUrl
  );

  const schema = buildExtractionSchema(fields);
  const prompt = buildTextExtractionPrompt(fields, pageTexts, fewShotExamples);

  const result = await generateText({
    model,
    system: EXTRACTION_SYSTEM_PROMPT,
    prompt,
    output: Output.object({ schema }),
  });

  return {
    data: result.output as ExtractionOutput,
    usage: {
      inputTokens: result.usage.inputTokens ?? 0,
      outputTokens: result.usage.outputTokens ?? 0,
    },
    modelId: result.response.modelId,
  };
}
