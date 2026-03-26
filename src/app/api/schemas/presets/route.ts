import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import { getAllPresetTemplates, getPresetTemplate } from "@/lib/presets/templates";
import { z } from "zod";

const createFromPresetSchema = z.object({
  preset_id: z.string().min(1, "Preset ID is required"),
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
});

/**
 * GET /api/schemas/presets
 * Returns all available preset templates
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const templates = getAllPresetTemplates();
    return NextResponse.json({ data: templates });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}

/**
 * POST /api/schemas/presets
 * Create a schema with fields from a preset template
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const body = await request.json();
    const parsed = createFromPresetSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError("Validation failed", parsed.error.flatten());
    }

    const { preset_id, name, description } = parsed.data;

    // Lookup preset template
    const preset = getPresetTemplate(preset_id);
    if (!preset) {
      return errors.notFound(`Preset "${preset_id}" not found`);
    }

    // Create schema
    const schemaName = name ?? preset.name;
    const schemaDescription =
      description ?? preset.description;

    const { data: schema, error: schemaError } = await supabase
      .from("extraction_schemas")
      .insert({
        name: schemaName,
        description: schemaDescription,
        user_id: user.id,
      })
      .select()
      .single();

    if (schemaError) {
      return errors.internal("Failed to create schema", schemaError.message);
    }

    // Insert all preset fields
    const fieldRows = preset.fields.map((field) => ({
      schema_id: schema.id,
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

    const { data: fields, error: fieldsError } = await supabase
      .from("extraction_fields")
      .insert(fieldRows)
      .select();

    if (fieldsError) {
      // Rollback: delete the schema if field insertion fails
      await supabase.from("extraction_schemas").delete().eq("id", schema.id);
      return errors.internal("Failed to create fields", fieldsError.message);
    }

    return NextResponse.json(
      {
        data: {
          ...schema,
          fields: fields ?? [],
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
