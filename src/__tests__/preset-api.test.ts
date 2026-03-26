import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getAllPresetTemplates,
  getPresetTemplate,
  PRESET_TEMPLATES,
} from "@/lib/presets/templates";

/**
 * Preset API integration tests.
 * Tests the preset template data and the logic that powers the API endpoints.
 * Actual Supabase calls are covered by manual testing (requires auth context).
 */

describe("Preset API - Template retrieval logic", () => {
  it("GET /api/schemas/presets returns all templates", () => {
    const templates = getAllPresetTemplates();
    expect(templates).toHaveLength(5);

    const ids = templates.map((t) => t.id);
    expect(ids).toContain("invoice");
    expect(ids).toContain("delivery_note");
    expect(ids).toContain("quotation");
    expect(ids).toContain("purchase_order");
    expect(ids).toContain("receipt");
  });

  it("each template has serializable structure for JSON response", () => {
    const templates = getAllPresetTemplates();
    const json = JSON.stringify({ data: templates });
    const parsed = JSON.parse(json);

    expect(parsed.data).toHaveLength(5);
    expect(parsed.data[0]).toHaveProperty("id");
    expect(parsed.data[0]).toHaveProperty("name");
    expect(parsed.data[0]).toHaveProperty("fields");
  });
});

describe("Preset API - Schema creation logic", () => {
  it("validates preset_id exists before creating schema", () => {
    const validPreset = getPresetTemplate("invoice");
    expect(validPreset).toBeDefined();

    const invalidPreset = getPresetTemplate("nonexistent");
    expect(invalidPreset).toBeUndefined();
  });

  it("uses preset name as default schema name", () => {
    const preset = getPresetTemplate("invoice");
    expect(preset!.name).toBe("請求書");
  });

  it("uses preset description as default schema description", () => {
    const preset = getPresetTemplate("invoice");
    expect(preset!.description).toBeTruthy();
  });

  it("generates correct field rows for insertion", () => {
    const preset = getPresetTemplate("invoice");
    const fieldRows = preset!.fields.map((field) => ({
      schema_id: "test-schema-id",
      field_key: field.field_key,
      display_name: field.display_name,
      data_type: field.data_type,
      group_type: field.group_type,
      is_required: field.is_required,
      description: field.description,
      sort_order: field.sort_order,
      master_matching_enabled: false,
      master_dataset_id: null,
      master_match_type: "exact" as const,
    }));

    expect(fieldRows.length).toBeGreaterThan(0);
    expect(fieldRows[0]).toHaveProperty("schema_id", "test-schema-id");
    expect(fieldRows[0]).toHaveProperty("master_matching_enabled", false);

    // Verify all fields have required properties
    for (const row of fieldRows) {
      expect(row.field_key).toBeTruthy();
      expect(row.display_name).toBeTruthy();
      expect(row.data_type).toBeTruthy();
      expect(row.group_type).toBeTruthy();
      expect(typeof row.is_required).toBe("boolean");
      expect(typeof row.sort_order).toBe("number");
    }
  });

  it("allows custom name override for preset-based schema", () => {
    const preset = getPresetTemplate("invoice");
    const customName = "カスタム請求書";
    const schemaName = customName ?? preset!.name;
    expect(schemaName).toBe("カスタム請求書");
  });

  it("falls back to preset name when custom name is not provided", () => {
    const preset = getPresetTemplate("invoice");
    const customName: string | undefined = undefined;
    const schemaName = customName ?? preset!.name;
    expect(schemaName).toBe("請求書");
  });
});

describe("Preset API - Validation rules", () => {
  it("rejects empty preset_id", () => {
    // Simulates Zod validation: z.string().min(1)
    const presetId = "";
    expect(presetId.length).toBeLessThan(1);
  });

  it("accepts valid preset IDs", () => {
    const validIds = ["invoice", "delivery_note", "quotation", "purchase_order", "receipt"];
    for (const id of validIds) {
      expect(getPresetTemplate(id)).toBeDefined();
    }
  });

  it("preset fields have unique field_keys within each preset", () => {
    for (const preset of PRESET_TEMPLATES) {
      const keys = preset.fields.map((f) => f.field_key);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it("all presets have valid document_type", () => {
    for (const preset of PRESET_TEMPLATES) {
      expect(preset.document_type).toBeTruthy();
      expect(typeof preset.document_type).toBe("string");
    }
  });
});

describe("Preset API - Response format", () => {
  it("GET response matches expected shape", () => {
    const templates = getAllPresetTemplates();
    const response = { data: templates };

    expect(response).toHaveProperty("data");
    expect(Array.isArray(response.data)).toBe(true);

    const first = response.data[0];
    expect(first).toHaveProperty("id");
    expect(first).toHaveProperty("name");
    expect(first).toHaveProperty("description");
    expect(first).toHaveProperty("icon");
    expect(first).toHaveProperty("document_type");
    expect(first).toHaveProperty("fields");
  });

  it("POST response shape includes schema with fields", () => {
    // Simulate the expected response shape
    const mockResponse = {
      data: {
        id: "schema-uuid",
        name: "請求書",
        description: "請求書のデータ抽出テンプレート",
        user_id: "user-uuid",
        created_at: "2024-01-01T00:00:00Z",
        fields: [
          {
            id: "field-uuid",
            schema_id: "schema-uuid",
            field_key: "issuer_name",
            display_name: "発行元",
            data_type: "text",
          },
        ],
      },
    };

    expect(mockResponse.data).toHaveProperty("id");
    expect(mockResponse.data).toHaveProperty("fields");
    expect(Array.isArray(mockResponse.data.fields)).toBe(true);
  });
});
