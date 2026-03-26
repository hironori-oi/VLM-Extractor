import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errors } from "@/lib/api/error-handler";
import Papa from "papaparse";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    // Verify dataset ownership and get name
    const { data: dataset, error: datasetError } = await supabase
      .from("master_datasets")
      .select("id, name")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (datasetError || !dataset) {
      return errors.notFound("Master dataset not found");
    }

    const { data: records, error } = await supabase
      .from("master_records")
      .select("value, aliases, metadata")
      .eq("dataset_id", id)
      .order("sort_order", { ascending: true });

    if (error) {
      return errors.internal("Failed to fetch records", error.message);
    }

    const csvRows = (records ?? []).map((r) => ({
      value: r.value,
      aliases: r.aliases ? r.aliases.join(";") : "",
      metadata: r.metadata ? JSON.stringify(r.metadata) : "",
    }));

    const csv = Papa.unparse(csvRows, {
      columns: ["value", "aliases", "metadata"],
    });

    // UTF-8 BOM
    const bom = "\uFEFF";
    const csvWithBom = bom + csv;

    return new NextResponse(csvWithBom, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(dataset.name)}.csv"`,
      },
    });
  } catch (error) {
    return errors.internal(
      "An unexpected error occurred",
      error instanceof Error ? error.message : undefined
    );
  }
}
