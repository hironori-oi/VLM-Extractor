import { PDF_LIMITS } from './constants';
import { enhanceImage, shouldEnhance, type EnhancementOptions } from './image-enhancer';

export interface VlmPdfData {
  base64: string;
  mimeType: string;
}

/**
 * Prepare PDF data for VLM processing.
 *
 * Strategy: Send the entire PDF as raw base64 directly to the VLM.
 * GPT-4o and similar models support PDF file input natively,
 * so canvas-based page rendering is unnecessary.
 *
 * If page-specific extraction is needed, the VLM prompt specifies the page number.
 */
export async function preparePdfForVlm(
  pdfBuffer: Buffer,
  _pageNumber?: number
): Promise<VlmPdfData> {
  if (pdfBuffer.length > PDF_LIMITS.MAX_FILE_SIZE) {
    throw new Error(
      `PDF file size ${(pdfBuffer.length / 1024 / 1024).toFixed(1)}MB exceeds maximum ${PDF_LIMITS.MAX_FILE_SIZE / 1024 / 1024}MB`
    );
  }

  // Convert the entire PDF buffer to base64 for VLM consumption
  const base64 = pdfBuffer.toString('base64');

  return {
    base64,
    mimeType: 'application/pdf',
  };
}

/**
 * Prepare a specific page image for VLM processing using sharp.
 * This is a fallback for models that don't support PDF input directly.
 * Requires the raw image data (e.g., from a scanned document stored as an image).
 *
 * When `autoEnhance` is true (default), automatically detects low-quality
 * scans and applies the image enhancement pipeline.
 */
export async function prepareImageForVlm(
  imageBuffer: Buffer,
  mimeType: string = 'image/png',
  options?: {
    autoEnhance?: boolean;
    enhancementOptions?: Partial<EnhancementOptions>;
  }
): Promise<VlmPdfData> {
  const autoEnhance = options?.autoEnhance ?? true;

  // Use the enhancement pipeline if auto-enhance is enabled
  if (autoEnhance) {
    const needsEnhancement = await shouldEnhance(imageBuffer);
    if (needsEnhancement || options?.enhancementOptions) {
      const result = await enhanceImage(imageBuffer, options?.enhancementOptions);
      const base64 = result.buffer.toString('base64');
      return {
        base64,
        mimeType: result.mimeType,
      };
    }
  }

  // Default processing: resize + normalize + sharpen
  try {
    const sharp = (await import('sharp')).default;

    const processed = await sharp(imageBuffer)
      .resize({
        width: PDF_LIMITS.MAX_IMAGE_WIDTH,
        withoutEnlargement: true,
      })
      .normalize()
      .sharpen({ sigma: 1.0 })
      .png()
      .toBuffer();

    const base64 = processed.toString('base64');
    return {
      base64,
      mimeType,
    };
  } catch {
    // Fallback: return raw base64 if sharp is unavailable
    const base64 = imageBuffer.toString('base64');
    return {
      base64,
      mimeType,
    };
  }
}
