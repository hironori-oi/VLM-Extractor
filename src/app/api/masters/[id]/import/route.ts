import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import Papa from "papaparse";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    // Verify dataset ownership
    const { error: datasetError } = await supabase
      .from("master_datasets")
      .select("id")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (datasetError) {
      return errors.notFound("Master dataset not found");
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return errors.badRequest("No file provided");
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // Auto-detect encoding: UTF-8 BOM, UTF-8, or Shift_JIS
    let csvText: string;
    if (buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
      // UTF-8 BOM
      csvText = buffer.slice(3).toString("utf-8");
    } else {
      // Try UTF-8 first
      csvText = buffer.toString("utf-8");
      // Simple heuristic: if decoding produces replacement characters, try Shift_JIS
      if (csvText.includes("\ufffd")) {
        const decoder = new TextDecoder("shift_jis");
        csvText = decoder.decode(buffer);
      }
    }

    const parsed = Papa.parse<string[]>(csvText, {
      header: false,
      skipEmptyLines: true,
    });

    if (parsed.errors.length > 0) {
      return errors.badRequest("CSV parse error", parsed.errors);
    }

    const rows = parsed.data;
    // Skip header row if it looks like a header
    const startIndex =
      rows.length > 0 &&
      rows[0][0]?.toLowerCase() === "value"
        ? 1
        : 0;

    const records = rows.slice(startIndex).map((row, index) => ({
      dataset_id: id,
      user_id: user.id,
      value: row[0]?.trim() ?? "",
      aliases: row[1]
        ? row[1]
            .split(";")
            .map((a: string) => a.trim())
            .filter(Boolean)
        : null,
      metadata: row[2] ? tryParseJson(row[2].trim()) : null,
      sort_order: startIndex + index,
    }));

    // Filter out empty value rows
    const validRecords = records.filter((r) => r.value.length > 0);

    if (validRecords.length === 0) {
      return errors.badRequest("No valid records found in CSV");
    }

    // Insert in batches of 500
    const batchSize = 500;
    let insertedCount = 0;

    for (let i = 0; i < validRecords.length; i += batchSize) {
      const batch = validRecords.slice(i, i + batchSize);
      const { error } = await supabase.from("master_records").insert(batch);

      if (error) {
        return errors.internal(
          `Failed to import records (batch ${Math.floor(i / batchSize) + 1})`,
          error.message
        );
      }
      insertedCount += batch.length;
    }

    return NextResponse.json({
      data: {
        imported: insertedCount,
        total_rows: rows.length - startIndex,
        skipped: rows.length - startIndex - insertedCount,
      },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}

function tryParseJson(str: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(str);
    if (typeof parsed === "object" && parsed !== null) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}
