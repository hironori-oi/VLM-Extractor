import { describe, it, expect } from "vitest";
import {
  detectCorrectionType,
  computeCorrectionDiffs,
  buildCorrectionLogs,
} from "@/lib/feedback/correction-logger";

describe("detectCorrectionType", () => {
  it("returns 'missing' when raw is null and corrected has value", () => {
    expect(detectCorrectionType(null, "hello")).toBe("missing");
    expect(detectCorrectionType(undefined, "hello")).toBe("missing");
    expect(detectCorrectionType("", "hello")).toBe("missing");
  });

  it("returns 'extra_field' when raw has value and corrected is null", () => {
    expect(detectCorrectionType("hello", null)).toBe("extra_field");
    expect(detectCorrectionType("hello", undefined)).toBe("extra_field");
    expect(detectCorrectionType("hello", "")).toBe("extra_field");
  });

  it("returns 'wrong_value' for different values", () => {
    expect(detectCorrectionType("abc", "xyz")).toBe("wrong_value");
    expect(detectCorrectionType(100, 200)).toBe("wrong_value");
  });

  it("returns 'format_error' for numeric format differences", () => {
    expect(detectCorrectionType("1,000", "1000")).toBe("format_error");
    expect(detectCorrectionType("10,000", "10000")).toBe("format_error");
  });

  it("returns 'format_error' for date format differences", () => {
    expect(detectCorrectionType("2024/01/15", "2024-01-15")).toBe("format_error");
    expect(detectCorrectionType("2024.01.15", "2024/01/15")).toBe("format_error");
  });

  it("returns 'wrong_value' when both are null/empty", () => {
    // Both empty but different types -- edge case
    expect(detectCorrectionType(null, null)).toBe("wrong_value");
  });
});

describe("computeCorrectionDiffs", () => {
  it("returns empty array for identical data", () => {
    const data = { name: "Alice", age: 30 };
    expect(computeCorrectionDiffs(data, data)).toEqual([]);
  });

  it("detects changed values", () => {
    const prev = { name: "Alice", age: 30 };
    const next = { name: "Bob", age: 30 };
    const diffs = computeCorrectionDiffs(prev, next);
    expect(diffs).toHaveLength(1);
    expect(diffs[0].field_key).toBe("name");
    expect(diffs[0].raw_value).toBe("Alice");
    expect(diffs[0].corrected_value).toBe("Bob");
    expect(diffs[0].correction_type).toBe("wrong_value");
  });

  it("detects missing values filled in", () => {
    const prev = { name: null };
    const next = { name: "Alice" };
    const diffs = computeCorrectionDiffs(
      prev as Record<string, unknown>,
      next
    );
    expect(diffs).toHaveLength(1);
    expect(diffs[0].correction_type).toBe("missing");
  });

  it("detects removed fields", () => {
    const prev = { name: "Alice", extra: "data" };
    const next = { name: "Alice" };
    const diffs = computeCorrectionDiffs(prev, next);
    expect(diffs).toHaveLength(1);
    expect(diffs[0].field_key).toBe("extra");
    expect(diffs[0].correction_type).toBe("extra_field");
  });

  it("detects multiple changes at once", () => {
    const prev = { a: "1", b: null, c: "keep", d: "remove" };
    const next = { a: "2", b: "new", c: "keep" };
    const diffs = computeCorrectionDiffs(
      prev as Record<string, unknown>,
      next
    );
    expect(diffs).toHaveLength(3);

    const fieldKeys = diffs.map((d) => d.field_key).sort();
    expect(fieldKeys).toEqual(["a", "b", "d"]);
  });
});

describe("buildCorrectionLogs", () => {
  it("builds complete log entries with user/document/schema info", () => {
    const logs = buildCorrectionLogs({
      documentId: "doc-1",
      schemaId: "schema-1",
      userId: "user-1",
      previousData: { amount: "1000" },
      newData: { amount: "2000" },
    });

    expect(logs).toHaveLength(1);
    expect(logs[0]).toEqual({
      document_id: "doc-1",
      schema_id: "schema-1",
      field_key: "amount",
      raw_value: "1000",
      corrected_value: "2000",
      correction_type: "wrong_value",
      user_id: "user-1",
    });
  });

  it("returns empty array when no changes", () => {
    const logs = buildCorrectionLogs({
      documentId: "doc-1",
      schemaId: "schema-1",
      userId: "user-1",
      previousData: { a: "1" },
      newData: { a: "1" },
    });
    expect(logs).toEqual([]);
  });
});
