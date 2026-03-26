// Use legacy build for Node.js (no DOMMatrix dependency)

import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';

// Disable worker for server-side usage
// Disable worker - use fake worker for Node.js
GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/legacy/build/pdf.worker.mjs',
  import.meta.url
).toString();

export interface PageText {
  pageNumber: number;
  text: string;
}

export interface TextExtractionResult {
  pages: PageText[];
}

/**
 * Extract text content from a text-based PDF using pdfjs-dist.
 * Returns text organized by page.
 */
export async function extractTextFromPdf(
  pdfBuffer: Buffer
): Promise<TextExtractionResult> {
  const data = new Uint8Array(pdfBuffer);
  const pdf = await getDocument({
    data,
    useWorkerFetch: false,
    isEvalSupported: false,
    useSystemFonts: true,
  }).promise;

  const pages: PageText[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();

    // Reconstruct text with approximate line breaks based on y-position
    let lastY: number | null = null;
    let text = '';

    for (const item of textContent.items) {
      if (!('str' in item)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const transform = (item as any).transform as number[] | undefined;
      const y = transform ? transform[5] : null;

      if (lastY !== null && y !== null && Math.abs(y - lastY) > 2) {
        text += '\n';
      }
      text += item.str;
      if (y !== null) lastY = y;
    }

    pages.push({ pageNumber: i, text: text.trim() });
  }

  return { pages };
}
