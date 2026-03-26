import { describe, it, expect, vi } from "vitest";
import { processWithConcurrency } from "@/lib/batch/queue";

describe("processWithConcurrency", () => {
  it("processes all items successfully", async () => {
    const items = [1, 2, 3, 4, 5];
    const processor = async (item: number) => item * 2;

    const result = await processWithConcurrency(items, processor, {
      concurrency: 3,
    });

    expect(result.succeeded).toBe(5);
    expect(result.failed).toBe(0);
    expect(result.results.length).toBe(5);
    expect(
      result.results.map((r) =>
        r.status === "fulfilled" ? r.value : null
      )
    ).toEqual([2, 4, 6, 8, 10]);
  });

  it("respects concurrency limit", async () => {
    let maxConcurrent = 0;
    let currentConcurrent = 0;
    const concurrency = 2;
    const items = [1, 2, 3, 4, 5];

    const processor = async (item: number) => {
      currentConcurrent++;
      maxConcurrent = Math.max(maxConcurrent, currentConcurrent);
      await new Promise((resolve) => setTimeout(resolve, 10));
      currentConcurrent--;
      return item;
    };

    await processWithConcurrency(items, processor, { concurrency });

    expect(maxConcurrent).toBeLessThanOrEqual(concurrency);
  });

  it("continues processing when some items fail", async () => {
    const items = [1, 2, 3, 4, 5];
    const processor = async (item: number) => {
      if (item === 3) throw new Error("Item 3 failed");
      return item * 2;
    };

    const result = await processWithConcurrency(items, processor, {
      concurrency: 2,
    });

    expect(result.succeeded).toBe(4);
    expect(result.failed).toBe(1);
    expect(result.results[2].status).toBe("rejected");
    expect(result.results[0].status).toBe("fulfilled");
  });

  it("calls onTaskComplete for each item", async () => {
    const items = [1, 2, 3];
    const completedIndices: number[] = [];
    const onTaskComplete = vi.fn((index: number) => {
      completedIndices.push(index);
    });

    await processWithConcurrency(items, async (item) => item, {
      concurrency: 1,
      onTaskComplete,
    });

    expect(onTaskComplete).toHaveBeenCalledTimes(3);
    expect(completedIndices).toEqual([0, 1, 2]);
  });

  it("stops processing when cancelled", async () => {
    let processedCount = 0;
    let cancelled = false;
    const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

    const processor = async (item: number) => {
      processedCount++;
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (item === 2) cancelled = true;
      return item;
    };

    const result = await processWithConcurrency(items, processor, {
      concurrency: 1,
      isCancelled: () => cancelled,
    });

    // After item 2 completes and sets cancelled, remaining items should be cancelled
    expect(result.succeeded).toBeLessThan(items.length);
    expect(result.failed).toBeGreaterThan(0);
  });

  it("handles empty items array", async () => {
    const result = await processWithConcurrency(
      [],
      async () => "test",
      { concurrency: 5 }
    );

    expect(result.succeeded).toBe(0);
    expect(result.failed).toBe(0);
    expect(result.results.length).toBe(0);
  });

  it("uses dynamic concurrency from getConcurrency", async () => {
    let dynamicConcurrency = 1;
    const items = [1, 2, 3, 4];

    const result = await processWithConcurrency(items, async (item) => item, {
      concurrency: 5,
      getConcurrency: () => dynamicConcurrency,
    });

    expect(result.succeeded).toBe(4);
  });
});
