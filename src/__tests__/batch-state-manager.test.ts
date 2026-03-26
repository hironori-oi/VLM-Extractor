import { describe, it, expect, beforeEach } from "vitest";
import {
  requestCancellation,
  isCancelled,
  clearCancellation,
  determineBatchStatus,
} from "@/lib/batch/batch-state-manager";

describe("batch-state-manager", () => {
  const testJobId = "test-job-123";

  beforeEach(() => {
    clearCancellation(testJobId);
  });

  describe("requestCancellation / isCancelled / clearCancellation", () => {
    it("returns false when no cancellation requested", () => {
      expect(isCancelled(testJobId)).toBe(false);
    });

    it("returns true after cancellation requested", () => {
      requestCancellation(testJobId);
      expect(isCancelled(testJobId)).toBe(true);
    });

    it("returns false after cancellation cleared", () => {
      requestCancellation(testJobId);
      clearCancellation(testJobId);
      expect(isCancelled(testJobId)).toBe(false);
    });

    it("does not affect other job IDs", () => {
      requestCancellation(testJobId);
      expect(isCancelled("other-job")).toBe(false);
    });
  });

  describe("determineBatchStatus", () => {
    it("returns cancelled when wasCancelled is true", () => {
      expect(determineBatchStatus(5, 3, 2, true)).toBe("cancelled");
    });

    it("returns succeeded when all documents succeeded", () => {
      expect(determineBatchStatus(5, 5, 0, false)).toBe("succeeded");
    });

    it("returns partial when some succeeded and some failed", () => {
      expect(determineBatchStatus(5, 3, 2, false)).toBe("partial");
    });

    it("returns failed when no documents succeeded", () => {
      expect(determineBatchStatus(5, 0, 5, false)).toBe("failed");
    });

    it("returns partial when at least one succeeded", () => {
      expect(determineBatchStatus(5, 1, 4, false)).toBe("partial");
    });
  });
});
