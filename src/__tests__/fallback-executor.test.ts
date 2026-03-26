import { describe, it, expect, vi } from "vitest";
import { executeWithFallback } from "@/lib/ai/fallback-executor";
import type { FallbackConfig, FallbackModelConfig } from "@/types/fallback";

function makeConfig(
  overrides?: Partial<FallbackConfig>
): FallbackConfig {
  return {
    primary: {
      provider: "openai",
      modelId: "gpt-4o-mini",
      apiKey: "key-1",
    },
    fallbacks: [
      {
        provider: "anthropic",
        modelId: "claude-sonnet-4-6-20250514",
        apiKey: "key-2",
      },
    ],
    retry: {
      maxRetries: 1,
      initialDelayMs: 1, // Fast for tests
      backoffMultiplier: 1,
    },
    ...overrides,
  };
}

describe("executeWithFallback", () => {
  it("returns result from primary model on success", async () => {
    const config = makeConfig();
    const operation = vi.fn(async (model: FallbackModelConfig) => ({
      text: `Response from ${model.modelId}`,
    }));

    const result = await executeWithFallback(config, operation);

    expect(result.data.text).toBe("Response from gpt-4o-mini");
    expect(result.usedModel.provider).toBe("openai");
    expect(result.usedModel.modelId).toBe("gpt-4o-mini");
    expect(result.usedFallback).toBe(false);
    expect(result.errors).toHaveLength(0);
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("retries primary then succeeds on retry", async () => {
    const config = makeConfig();
    let callCount = 0;
    const operation = vi.fn(async (model: FallbackModelConfig) => {
      callCount++;
      if (callCount === 1) {
        throw Object.assign(new Error("Rate limit"), { status: 429 });
      }
      return { text: `Retry success from ${model.modelId}` };
    });

    const result = await executeWithFallback(config, operation);

    expect(result.data.text).toBe("Retry success from gpt-4o-mini");
    expect(result.usedModel.modelId).toBe("gpt-4o-mini");
    expect(result.usedFallback).toBe(false);
    expect(result.totalAttempts).toBe(2);
  });

  it("falls back to secondary model when primary exhausts retries", async () => {
    const config = makeConfig();
    const operation = vi.fn(async (model: FallbackModelConfig) => {
      if (model.provider === "openai") {
        throw Object.assign(new Error("OpenAI down"), { status: 500 });
      }
      return { text: `Fallback from ${model.modelId}` };
    });

    const result = await executeWithFallback(config, operation);

    expect(result.data.text).toBe("Fallback from claude-sonnet-4-6-20250514");
    expect(result.usedModel.provider).toBe("anthropic");
    expect(result.usedFallback).toBe(true);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0].provider).toBe("openai");
  });

  it("throws when all models fail", async () => {
    const config = makeConfig();
    const operation = vi.fn(async () => {
      throw Object.assign(new Error("All down"), { status: 503 });
    });

    await expect(executeWithFallback(config, operation)).rejects.toThrow(
      "All models failed"
    );
  });

  it("does not retry non-retryable errors, moves to fallback", async () => {
    const config = makeConfig();
    const operation = vi.fn(async (model: FallbackModelConfig) => {
      if (model.provider === "openai") {
        throw new Error("Invalid API key"); // Non-retryable
      }
      return { text: "fallback ok" };
    });

    const result = await executeWithFallback(config, operation);

    expect(result.data.text).toBe("fallback ok");
    expect(result.usedFallback).toBe(true);
    // Primary should have been called only once (no retry for non-retryable)
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].attempt).toBe(1);
  });

  it("works with no fallback models configured", async () => {
    const config = makeConfig({ fallbacks: [] });
    const operation = vi.fn(async () => ({ text: "only primary" }));

    const result = await executeWithFallback(config, operation);

    expect(result.data.text).toBe("only primary");
    expect(result.usedFallback).toBe(false);
  });

  it("throws with no fallbacks when primary fails", async () => {
    const config = makeConfig({ fallbacks: [] });
    const operation = vi.fn(async () => {
      throw new Error("Primary failed");
    });

    await expect(executeWithFallback(config, operation)).rejects.toThrow(
      "All models failed"
    );
  });

  it("records errors from each failed model", async () => {
    const config = makeConfig({
      fallbacks: [
        { provider: "anthropic", modelId: "claude-sonnet-4-6-20250514", apiKey: "k2" },
        { provider: "google", modelId: "gemini-2.5-flash", apiKey: "k3" },
      ],
    });

    let callIndex = 0;
    const operation = vi.fn(async (model: FallbackModelConfig) => {
      callIndex++;
      if (callIndex <= 6) {
        // First two models fail (retryable), third succeeds
        if (model.provider === "google") {
          return { text: "google ok" };
        }
        throw Object.assign(new Error(`${model.provider} error`), { status: 500 });
      }
      return { text: "ok" };
    });

    const result = await executeWithFallback(config, operation);

    expect(result.data.text).toBe("google ok");
    expect(result.usedFallback).toBe(true);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0].provider).toBe("openai");
    expect(result.errors[1].provider).toBe("anthropic");
  });
});
