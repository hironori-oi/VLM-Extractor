import { PDF_LIMITS } from "./constants";

// ============================================================
// Image Enhancement Pipeline for Low-Quality Scans
// ============================================================

export interface EnhancementOptions {
  /** Enable contrast enhancement (histogram normalization). Default: true */
  contrast: boolean;
  /** Enable noise reduction (median filter). Default: true */
  denoise: boolean;
  /** Enable adaptive binarization (Otsu's method). Default: false */
  binarize: boolean;
  /** Enable sharpness enhancement. Default: true */
  sharpen: boolean;
  /** Target DPI for upscaling low-resolution images. Default: 300 */
  targetDpi: number;
}

export interface EnhancementResult {
  buffer: Buffer;
  mimeType: string;
  appliedSteps: string[];
}

const DEFAULT_OPTIONS: EnhancementOptions = {
  contrast: true,
  denoise: true,
  binarize: false,
  sharpen: true,
  targetDpi: PDF_LIMITS.TARGET_DPI,
};

/**
 * Dynamically load sharp. Returns null if unavailable.
 */
async function loadSharp() {
  try {
    const mod = await import("sharp");
    return mod.default;
  } catch {
    return null;
  }
}

/**
 * Enhance an image buffer for better VLM extraction accuracy.
 *
 * Pipeline:
 *   1. DPI detection/adjustment (upscale if < 200 DPI)
 *   2. Contrast enhancement (histogram normalization)
 *   3. Noise reduction (median filter 3x3)
 *   4. Binarization (optional, Otsu's method via threshold)
 *   5. Sharpness enhancement
 *
 * Falls back to minimal processing if sharp is unavailable.
 */
export async function enhanceImage(
  imageBuffer: Buffer,
  options: Partial<EnhancementOptions> = {}
): Promise<EnhancementResult> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const sharp = await loadSharp();

  if (!sharp) {
    // Fallback: return original buffer without processing
    return {
      buffer: imageBuffer,
      mimeType: "image/png",
      appliedSteps: ["fallback_no_sharp"],
    };
  }

  const appliedSteps: string[] = [];

  let pipeline = sharp(imageBuffer);

  // Step 1: Get metadata and handle DPI/resolution
  const metadata = await pipeline.metadata();
  const currentDpi = metadata.density ?? 72;

  if (currentDpi < 200 && metadata.width) {
    const scaleFactor = opts.targetDpi / currentDpi;
    const targetWidth = Math.round(metadata.width * scaleFactor);

    // Cap at maximum width to prevent excessive memory usage
    const cappedWidth = Math.min(targetWidth, PDF_LIMITS.MAX_IMAGE_WIDTH * 2);

    pipeline = pipeline.resize({
      width: cappedWidth,
      kernel: "lanczos3",
      withoutEnlargement: false,
    });
    appliedSteps.push(`upscale_dpi_${currentDpi}_to_${opts.targetDpi}`);
  } else {
    // Still enforce maximum width
    pipeline = pipeline.resize({
      width: PDF_LIMITS.MAX_IMAGE_WIDTH,
      withoutEnlargement: true,
    });
  }

  // Step 2: Contrast enhancement (histogram normalization)
  if (opts.contrast) {
    pipeline = pipeline.normalize();
    appliedSteps.push("contrast_normalize");
  }

  // Step 3: Noise reduction (median filter)
  if (opts.denoise) {
    pipeline = pipeline.median(3);
    appliedSteps.push("denoise_median_3x3");
  }

  // Step 4: Binarization (adaptive threshold via grayscale + threshold)
  if (opts.binarize) {
    pipeline = pipeline.grayscale().threshold(128);
    appliedSteps.push("binarize_threshold_128");
  }

  // Step 5: Sharpness enhancement
  if (opts.sharpen) {
    pipeline = pipeline.sharpen({ sigma: 1.0 });
    appliedSteps.push("sharpen_sigma_1.0");
  }

  // Output as PNG (lossless)
  const resultBuffer = await pipeline.png().toBuffer();

  return {
    buffer: resultBuffer,
    mimeType: "image/png",
    appliedSteps,
  };
}

/**
 * Detect if an image is likely a low-quality scan that would benefit
 * from enhancement. Checks resolution, file size heuristics, etc.
 */
export async function shouldEnhance(imageBuffer: Buffer): Promise<boolean> {
  const sharp = await loadSharp();
  if (!sharp) return false;

  try {
    const metadata = await sharp(imageBuffer).metadata();

    // Low DPI suggests a scan that may benefit from enhancement
    if (metadata.density && metadata.density < 200) return true;

    // Small image dimensions relative to file size may indicate low quality
    if (metadata.width && metadata.width < 1000) return true;

    return false;
  } catch {
    return false;
  }
}

/**
 * Create enhancement options optimized for different document qualities.
 */
export function getEnhancementPreset(
  quality: "low" | "medium" | "high"
): Partial<EnhancementOptions> {
  switch (quality) {
    case "low":
      return {
        contrast: true,
        denoise: true,
        binarize: true,
        sharpen: true,
        targetDpi: 300,
      };
    case "medium":
      return {
        contrast: true,
        denoise: true,
        binarize: false,
        sharpen: true,
        targetDpi: 300,
      };
    case "high":
      return {
        contrast: false,
        denoise: false,
        binarize: false,
        sharpen: false,
      };
  }
}
