import { describe, it, expect } from "vitest";
import {
  detectDocumentType,
  calculateCorrectionRate,
} from "@/lib/feedback/few-shot-accumulator";

describe("detectDocumentType", () => {
  it("detects invoice", () => {
    const data = { document_title: "請求書", company: "Acme" };
    expect(detectDocumentType(data)).toBe("invoice");
  });

  it("detects delivery note", () => {
    const data = { title: "納品書", delivery_date: "2024-01-15" };
    expect(detectDocumentType(data)).toBe("delivery_note");
  });

  it("detects quotation", () => {
    const data = { title: "見積書", estimate_amount: 10000 };
    expect(detectDocumentType(data)).toBe("quotation");
  });

  it("detects purchase order", () => {
    const data = { title: "注文書", order_date: "2024-01-15" };
    expect(detectDocumentType(data)).toBe("purchase_order");
  });

  it("detects receipt", () => {
    const data = { title: "領収書", receipt_amount: 5000 };
    expect(detectDocumentType(data)).toBe("receipt");
  });

  it("returns 'other' for unrecognized documents", () => {
    const data = { foo: "bar", baz: 123 };
    expect(detectDocumentType(data)).toBe("other");
  });

  it("picks the best match when multiple keywords present", () => {
    // Has both invoice and receipt keywords but more invoice ones
    const data = {
      title: "請求書",
      invoice_number: "INV-001",
      amount: "請求金額",
      receipt_note: "領収書",
    };
    expect(detectDocumentType(data)).toBe("invoice");
  });
});

describe("calculateCorrectionRate", () => {
  it("returns 0 when no corrections", () => {
    const extracted = { a: "1", b: "2" };
    expect(calculateCorrectionRate(extracted, null)).toBe(0);
  });

  it("returns 0 when corrected data is identical", () => {
    const data = { a: "1", b: "2" };
    expect(calculateCorrectionRate(data, data)).toBe(0);
  });

  it("returns 0.5 when half the fields are corrected", () => {
    const extracted = { a: "1", b: "2" };
    const corrected = { a: "1", b: "changed" };
    expect(calculateCorrectionRate(extracted, corrected)).toBe(0.5);
  });

  it("returns 1 when all fields are corrected", () => {
    const extracted = { a: "1", b: "2" };
    const corrected = { a: "x", b: "y" };
    expect(calculateCorrectionRate(extracted, corrected)).toBe(1);
  });

  it("handles empty objects", () => {
    expect(calculateCorrectionRate({}, {})).toBe(0);
  });

  it("accounts for added fields", () => {
    const extracted = { a: "1" };
    const corrected = { a: "1", b: "new" };
    // 2 total keys, 1 changed -> 0.5
    expect(calculateCorrectionRate(extracted, corrected)).toBe(0.5);
  });
});
