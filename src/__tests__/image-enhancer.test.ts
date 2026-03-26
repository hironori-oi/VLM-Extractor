import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  enhanceImage,
  shouldEnhance,
  getEnhancementPreset,
} from "@/lib/pdf/image-enhancer";

// Mock sharp module since it may not be available in test environment
const mockMetadata = vi.fn();
const mockResize = vi.fn();
const mockNormalize = vi.fn();
const mockMedian = vi.fn();
const mockGrayscale = vi.fn();
const mockThreshold = vi.fn();
const mockSharpen = vi.fn();
const mockPng = vi.fn();
const mockToBuffer = vi.fn();

const mockSharpInstance = {
  metadata: mockMetadata,
  resize: mockResize,
  normalize: mockNormalize,
  median: mockMedian,
  grayscale: mockGrayscale,
  threshold: mockThreshold,
  sharpen: mockSharpen,
  png: mockPng,
  toBuffer: mockToBuffer,
};

// Chain returns
mockResize.mockReturnValue(mockSharpInstance);
mockNormalize.mockReturnValue(mockSharpInstance);
mockMedian.mockReturnValue(mockSharpInstance);
mockGrayscale.mockReturnValue(mockSharpInstance);
mockThreshold.mockReturnValue(mockSharpInstance);
mockSharpen.mockReturnValue(mockSharpInstance);
mockPng.mockReturnValue(mockSharpInstance);

const mockSharp = vi.fn().mockReturnValue(mockSharpInstance);

vi.mock("sharp", () => ({
  default: (...args: unknown[]) => mockSharp(...args),
}));

describe("enhanceImage", () => {
  const testBuffer = Buffer.from("test-image-data");
  const outputBuffer = Buffer.from("enhanced-image-data");

  beforeEach(() => {
    vi.clearAllMocks();
    mockMetadata.mockResolvedValue({
      width: 800,
      height: 600,
      density: 150,
      format: "png",
    });
    mockToBuffer.mockResolvedValue(outputBuffer);
  });

  it("applies default enhancement pipeline", async () => {
    const result = await enhanceImage(testBuffer);

    expect(result.buffer).toBe(outputBuffer);
    expect(result.mimeType).toBe("image/png");
    expect(result.appliedSteps).toContain("contrast_normalize");
    expect(result.appliedSteps).toContain("denoise_median_3x3");
    expect(result.appliedSteps).toContain("sharpen_sigma_1.0");
  });

  it("upscales low-DPI images", async () => {
    mockMetadata.mockResolvedValue({
      width: 800,
      height: 600,
      density: 100,
    });

    const result = await enhanceImage(testBuffer);

    expect(mockResize).toHaveBeenCalled();
    const resizeCall = mockResize.mock.calls[0][0];
    expect(resizeCall.withoutEnlargement).toBe(false);
    expect(result.appliedSteps.some((s: string) => s.startsWith("upscale_dpi_"))).toBe(
      true
    );
  });

  it("does not upscale high-DPI images", async () => {
    mockMetadata.mockResolvedValue({
      width: 2000,
      height: 1500,
      density: 300,
    });

    const result = await enhanceImage(testBuffer);

    // Should still call resize but with withoutEnlargement: true
    expect(mockResize).toHaveBeenCalled();
    const resizeCall = mockResize.mock.calls[0][0];
    expect(resizeCall.withoutEnlargement).toBe(true);
    expect(result.appliedSteps.some((s: string) => s.startsWith("upscale_dpi_"))).toBe(
      false
    );
  });

  it("applies binarization when option is set", async () => {
    const result = await enhanceImage(testBuffer, { binarize: true });

    expect(mockGrayscale).toHaveBeenCalled();
    expect(mockThreshold).toHaveBeenCalledWith(128);
    expect(result.appliedSteps).toContain("binarize_threshold_128");
  });

  it("skips contrast when disabled", async () => {
    const result = await enhanceImage(testBuffer, { contrast: false });

    expect(mockNormalize).not.toHaveBeenCalled();
    expect(result.appliedSteps).not.toContain("contrast_normalize");
  });

  it("skips denoise when disabled", async () => {
    const result = await enhanceImage(testBuffer, { denoise: false });

    expect(mockMedian).not.toHaveBeenCalled();
    expect(result.appliedSteps).not.toContain("denoise_median_3x3");
  });

  it("skips sharpen when disabled", async () => {
    const result = await enhanceImage(testBuffer, { sharpen: false });

    expect(mockSharpen).not.toHaveBeenCalled();
    expect(result.appliedSteps).not.toContain("sharpen_sigma_1.0");
  });

  it("outputs PNG format", async () => {
    await enhanceImage(testBuffer);
    expect(mockPng).toHaveBeenCalled();
  });
});

describe("shouldEnhance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns true for low-DPI images", async () => {
    mockMetadata.mockResolvedValue({ width: 2000, density: 100 });
    const result = await shouldEnhance(Buffer.from("test"));
    expect(result).toBe(true);
  });

  it("returns true for small images", async () => {
    mockMetadata.mockResolvedValue({ width: 500, density: 300 });
    const result = await shouldEnhance(Buffer.from("test"));
    expect(result).toBe(true);
  });

  it("returns false for high-quality images", async () => {
    mockMetadata.mockResolvedValue({ width: 2000, density: 300 });
    const result = await shouldEnhance(Buffer.from("test"));
    expect(result).toBe(false);
  });
});

describe("getEnhancementPreset", () => {
  it("returns aggressive options for low quality", () => {
    const options = getEnhancementPreset("low");
    expect(options.contrast).toBe(true);
    expect(options.denoise).toBe(true);
    expect(options.binarize).toBe(true);
    expect(options.sharpen).toBe(true);
  });

  it("returns moderate options for medium quality", () => {
    const options = getEnhancementPreset("medium");
    expect(options.contrast).toBe(true);
    expect(options.binarize).toBe(false);
  });

  it("returns minimal options for high quality", () => {
    const options = getEnhancementPreset("high");
    expect(options.contrast).toBe(false);
    expect(options.denoise).toBe(false);
    expect(options.binarize).toBe(false);
    expect(options.sharpen).toBe(false);
  });
});
