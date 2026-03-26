// Use legacy build for Node.js (no DOMMatrix dependency)

import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PdfType } from '@/types';

// Disable worker for server-side usage
// Disable worker - use fake worker for Node.js
GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/legacy/build/pdf.worker.mjs',
  import.meta.url
).toString();

const TEXT_DENSITY_THRESHOLD_HIGH = 100; // chars/page = text PDF
const TEXT_DENSITY_THRESHOLD_LOW = 10;   // chars/page = image PDF

export interface PdfClassification {
  type: PdfType;
  pageCount: number;
  textDensities: number[];
}

/**
 * Classify a PDF by analyzing text density per page.
 * - text: >100 chars per page on average
 * - image: <10 chars per page on average
 * - mixed: between thresholds or varies across pages
 */
export async function classifyPdf(pdfBuffer: Buffer): Promise<PdfClassification> {
  const data = new Uint8Array(pdfBuffer);
  const pdf = await getDocument({
    data,
    useWorkerFetch: false,
    isEvalSupported: false,
    useSystemFonts: true,
  }).promise;

  const pageCount = pdf.numPages;
  const textDensities: number[] = [];

  for (let i = 1; i <= pageCount; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const text = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .join('');
    textDensities.push(text.length);
  }

  const avgDensity =
    textDensities.reduce((sum, d) => sum + d, 0) / pageCount;

  let type: PdfType;
  if (avgDensity >= TEXT_DENSITY_THRESHOLD_HIGH) {
    type = 'text';
  } else if (avgDensity <= TEXT_DENSITY_THRESHOLD_LOW) {
    type = 'image';
  } else {
    type = 'mixed';
  }

  return { type, pageCount, textDensities };
}
