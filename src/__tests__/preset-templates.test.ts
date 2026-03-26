import { describe, it, expect } from "vitest";
import {
  PRESET_TEMPLATES,
  getPresetTemplate,
  getAllPresetTemplates,
  type PresetField,
} from "@/lib/presets/templates";

describe("PRESET_TEMPLATES", () => {
  it("contains exactly 5 preset templates", () => {
    expect(PRESET_TEMPLATES).toHaveLength(5);
  });

  it("has unique IDs for all presets", () => {
    const ids = PRESET_TEMPLATES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("each preset has required properties", () => {
    for (const preset of PRESET_TEMPLATES) {
      expect(preset.id).toBeTruthy();
      expect(preset.name).toBeTruthy();
      expect(preset.description).toBeTruthy();
      expect(preset.icon).toBeTruthy();
      expect(preset.document_type).toBeTruthy();
      expect(preset.fields.length).toBeGreaterThan(0);
    }
  });

  it("each field has valid data types", () => {
    const validDataTypes = [
      "text",
      "number",
      "date",
      "amount",
      "phone",
      "postal_code",
      "email",
      "choice",
    ];
    const validGroupTypes = ["header", "table"];

    for (const preset of PRESET_TEMPLATES) {
      for (const field of preset.fields) {
        expect(validDataTypes).toContain(field.data_type);
        expect(validGroupTypes).toContain(field.group_type);
      }
    }
  });

  it("each preset has sequential sort_order values", () => {
    for (const preset of PRESET_TEMPLATES) {
      const orders = preset.fields.map((f) => f.sort_order);
      for (let i = 0; i < orders.length; i++) {
        expect(orders[i]).toBe(i);
      }
    }
  });

  it("each field has a valid field_key format (alphanumeric + underscore)", () => {
    const pattern = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
    for (const preset of PRESET_TEMPLATES) {
      for (const field of preset.fields) {
        expect(field.field_key).toMatch(pattern);
      }
    }
  });
});

describe("Invoice preset (G-01)", () => {
  const invoice = PRESET_TEMPLATES.find((p) => p.id === "invoice");

  it("exists", () => {
    expect(invoice).toBeDefined();
  });

  it("has the correct required header fields", () => {
    const requiredHeaders = invoice!.fields.filter(
      (f) => f.group_type === "header" && f.is_required
    );
    const keys = requiredHeaders.map((f) => f.field_key);
    expect(keys).toContain("issuer_name");
    expect(keys).toContain("recipient_name");
    expect(keys).toContain("invoice_date");
    expect(keys).toContain("invoice_number");
    expect(keys).toContain("subtotal");
  });

  it("has table fields for line items", () => {
    const tableFields = invoice!.fields.filter(
      (f) => f.group_type === "table"
    );
    expect(tableFields.length).toBeGreaterThanOrEqual(4);
    const keys = tableFields.map((f) => f.field_key);
    expect(keys).toContain("item_name");
    expect(keys).toContain("quantity");
    expect(keys).toContain("unit_price");
    expect(keys).toContain("line_amount");
  });

  it("uses correct data types for financial fields", () => {
    const fieldMap = Object.fromEntries(
      invoice!.fields.map((f) => [f.field_key, f])
    );
    expect(fieldMap["subtotal"].data_type).toBe("amount");
    expect(fieldMap["tax_amount"].data_type).toBe("amount");
    expect(fieldMap["unit_price"].data_type).toBe("amount");
    expect(fieldMap["line_amount"].data_type).toBe("amount");
  });
});

describe("Delivery note preset (G-02)", () => {
  const deliveryNote = PRESET_TEMPLATES.find(
    (p) => p.id === "delivery_note"
  );

  it("exists and has expected fields", () => {
    expect(deliveryNote).toBeDefined();
    const keys = deliveryNote!.fields.map((f) => f.field_key);
    expect(keys).toContain("recipient_name");
    expect(keys).toContain("delivery_date");
    expect(keys).toContain("delivery_number");
    expect(keys).toContain("item_name");
    expect(keys).toContain("quantity");
  });

  it("has remarks as optional", () => {
    const remarks = deliveryNote!.fields.find(
      (f) => f.field_key === "remarks"
    );
    expect(remarks).toBeDefined();
    expect(remarks!.is_required).toBe(false);
  });
});

describe("Receipt preset (G-05)", () => {
  const receipt = PRESET_TEMPLATES.find((p) => p.id === "receipt");

  it("exists", () => {
    expect(receipt).toBeDefined();
  });

  it("has all header fields (no table fields)", () => {
    const tableFields = receipt!.fields.filter(
      (f) => f.group_type === "table"
    );
    expect(tableFields).toHaveLength(0);
  });

  it("has the required fields", () => {
    const requiredFields = receipt!.fields.filter((f) => f.is_required);
    const keys = requiredFields.map((f) => f.field_key);
    expect(keys).toContain("issuer_name");
    expect(keys).toContain("recipient_name");
    expect(keys).toContain("amount");
    expect(keys).toContain("receipt_date");
  });
});

describe("getPresetTemplate", () => {
  it("returns the correct preset for a valid ID", () => {
    const invoice = getPresetTemplate("invoice");
    expect(invoice).toBeDefined();
    expect(invoice!.name).toBe("請求書");
  });

  it("returns undefined for an invalid ID", () => {
    const result = getPresetTemplate("nonexistent");
    expect(result).toBeUndefined();
  });
});

describe("getAllPresetTemplates", () => {
  it("returns all presets", () => {
    const all = getAllPresetTemplates();
    expect(all).toHaveLength(5);
    expect(all).toEqual(PRESET_TEMPLATES);
  });
});
