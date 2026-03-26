"use client";

import { useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { HeaderFields } from "@/components/results/header-fields";
import { TableFields } from "@/components/results/table-fields";
import { ExportButton } from "@/components/results/export-button";
import { useToast } from "@/hooks/use-toast";
import type { ExtractionResult, ExtractionField } from "@/types";
import { TooltipProvider } from "@/components/ui/tooltip";

interface ResultWithRelations extends ExtractionResult {
  document?: { id: string; file_name: string; file_path: string; preview_url: string | null };
  schema?: { id: string; name: string };
  fields?: ExtractionField[];
}

export default function ResultDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const resultId = params.id as string;

  const { data: result, isLoading } = useQuery<ResultWithRelations>({
    queryKey: ["results", resultId],
    queryFn: async () => {
      const res = await fetch(`/api/results/${resultId}`);
      if (!res.ok) throw new Error("Failed to fetch result");
      const json = await res.json();
      return json.data;
    },
  });

  const [editedData, setEditedData] = useState<Record<string, unknown> | null>(
    null
  );

  // Extract the actual data from the nested { header: {...}, table: [...] } structure
  const rawData = useMemo(() => {
    const data = result?.corrected_data ?? result?.extracted_data ?? {};
    return data as Record<string, unknown>;
  }, [result]);

  const headerData = useMemo(() => {
    const hdr = rawData.header as Record<string, unknown> | undefined;
    return hdr ?? rawData;
  }, [rawData]);

  const headerFields = useMemo(() => {
    if (!result?.fields) return [];
    return result.fields
      .filter((f) => f.group_type === "header")
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((f) => {
        const fieldData = headerData[f.field_key] as
          | { value: unknown; confidence?: number }
          | unknown;
        let value = "";
        let confidence = result.confidence_scores?.[f.field_key] ?? 0;

        if (
          fieldData &&
          typeof fieldData === "object" &&
          fieldData !== null &&
          "value" in fieldData
        ) {
          const typed = fieldData as { value: unknown; confidence?: number };
          value = typed.value != null ? String(typed.value) : "";
          confidence = typed.confidence ?? confidence;
        } else if (fieldData != null) {
          value = String(fieldData);
        }

        if (editedData?.[f.field_key] != null) {
          value = String(editedData[f.field_key]);
        }

        return {
          key: f.field_key,
          displayName: f.display_name,
          value,
          confidence,
          masterMatch: f.master_matching_enabled
            ? { matched: true, matchedValue: value }
            : null,
        };
      });
  }, [result, headerData, editedData]);

  const tableColumns = useMemo(() => {
    if (!result?.fields) return [];
    return result.fields
      .filter((f) => f.group_type === "table")
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((f) => ({
        key: f.field_key,
        displayName: f.display_name,
        masterMatch: f.master_matching_enabled,
      }));
  }, [result]);

  const tableRows = useMemo(() => {
    if (!tableColumns.length) return [];
    const tableData = rawData.table as
      | Array<Record<string, unknown>>
      | undefined;
    if (!Array.isArray(tableData) || tableData.length === 0) return [];

    return tableData.map((row, rowIdx) => ({
      rowIndex: rowIdx,
      values: Object.fromEntries(
        tableColumns.map((col) => {
          const cellData = row[col.key] as
            | { value: unknown; confidence?: number }
            | unknown;
          let value = "";
          let confidence =
            result?.confidence_scores?.[`${col.key}.${rowIdx}`] ??
            result?.confidence_scores?.[col.key] ??
            0;

          if (
            cellData &&
            typeof cellData === "object" &&
            cellData !== null &&
            "value" in cellData
          ) {
            const typed = cellData as { value: unknown; confidence?: number };
            value = typed.value != null ? String(typed.value) : "";
            confidence = typed.confidence ?? confidence;
          } else if (cellData != null) {
            value = String(cellData);
          }

          return [
            col.key,
            {
              value,
              confidence,
              masterMatch: col.masterMatch
                ? { matched: true, matchedValue: value, candidates: [] }
                : null,
            },
          ];
        })
      ),
    }));
  }, [rawData, tableColumns, result]);

  const handleFieldUpdate = (key: string, newValue: string) => {
    setEditedData((prev) => ({
      ...(prev ?? {}),
      [key]: newValue,
    }));
  };

  const handleCellUpdate = (rowIndex: number, key: string, newValue: string) => {
    // For table edits, we'd need more complex state management
    // For now, store as flat key
    setEditedData((prev) => ({
      ...(prev ?? {}),
      [`${key}.${rowIndex}`]: newValue,
    }));
  };

  const saveCorrectionMutation = useMutation({
    mutationFn: async () => {
      if (!editedData) throw new Error("No changes to save");
      const res = await fetch(`/api/results/${resultId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ corrected_data: editedData }),
      });
      if (!res.ok) throw new Error("Failed to save corrections");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["results", resultId] });
      setEditedData(null);
      toast({ title: "変更を保存しました" });
    },
    onError: () => {
      toast({ title: "保存に失敗しました", variant: "destructive" });
    },
  });

  const confirmMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/results/${resultId}/confirm`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to confirm");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["results", resultId] });
      toast({ title: "結果を承認しました" });
    },
    onError: () => {
      toast({ title: "承認に失敗しました", variant: "destructive" });
    },
  });

  const handleExport = async (encoding: string) => {
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          result_ids: [resultId],
          encoding,
        }),
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `result_${resultId}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: "CSVをエクスポートしました" });
    } catch {
      toast({
        title: "エクスポートに失敗しました",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (!result) {
    return (
      <div className="flex flex-col items-center justify-center p-12">
        <p className="text-muted-foreground">結果が見つかりません</p>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => router.push("/results")}
        >
          一覧に戻る
        </Button>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="space-y-6">
        <div>
          <Button
            variant="ghost"
            size="sm"
            className="mb-4"
            onClick={() => router.push("/results")}
          >
            <ArrowLeft className="h-4 w-4" />
            結果一覧に戻る
          </Button>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                抽出結果詳細
              </h1>
              <p className="text-muted-foreground">
                {result.document?.file_name ?? "不明なファイル"} /{" "}
                {result.schema?.name ?? "不明なスキーマ"}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {editedData && (
                <Button
                  variant="outline"
                  onClick={() => saveCorrectionMutation.mutate()}
                  disabled={saveCorrectionMutation.isPending}
                >
                  <Save className="h-4 w-4" />
                  {saveCorrectionMutation.isPending
                    ? "保存中..."
                    : "変更を保存"}
                </Button>
              )}
              {result.is_confirmed ? (
                <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                  確認済み
                </Badge>
              ) : (
                <Button
                  onClick={() => confirmMutation.mutate()}
                  disabled={confirmMutation.isPending}
                >
                  <CheckCircle className="h-4 w-4" />
                  {confirmMutation.isPending ? "承認中..." : "承認"}
                </Button>
              )}
              <ExportButton onExport={handleExport} />
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left: PDF Preview */}
          <Card className="lg:row-span-2">
            <CardHeader>
              <CardTitle className="text-base">PDFプレビュー</CardTitle>
            </CardHeader>
            <CardContent>
              {result.document?.preview_url ? (
                <iframe
                  src={result.document.preview_url}
                  className="h-[600px] w-full rounded-md border"
                  title="PDF Preview"
                />
              ) : (
                <div className="flex h-[600px] items-center justify-center rounded-md border bg-muted">
                  <p className="text-sm text-muted-foreground">
                    プレビューを表示できません
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Right: Extracted data */}
          <div className="space-y-6">
            {/* Extraction info */}
            <Card>
              <CardContent className="pt-6">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">モデル:</span>{" "}
                    <span className="font-mono">{result.model_used}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">ステージ:</span>{" "}
                    <Badge variant="outline">{result.stage}</Badge>
                  </div>
                  <div>
                    <span className="text-muted-foreground">処理時間:</span>{" "}
                    {result.processing_time_ms
                      ? `${(result.processing_time_ms / 1000).toFixed(1)}秒`
                      : "-"}
                  </div>
                  <div>
                    <span className="text-muted-foreground">トークン:</span>{" "}
                    {result.token_usage
                      ? `${result.token_usage.input_tokens + result.token_usage.output_tokens}`
                      : "-"}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Header fields */}
            {headerFields.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">ヘッダー項目</CardTitle>
                </CardHeader>
                <CardContent>
                  <HeaderFields
                    fields={headerFields}
                    onFieldUpdate={handleFieldUpdate}
                  />
                </CardContent>
              </Card>
            )}

            {/* Table fields */}
            {tableColumns.length > 0 && tableRows.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">テーブル項目</CardTitle>
                </CardHeader>
                <CardContent>
                  <TableFields
                    columns={tableColumns}
                    rows={tableRows}
                    onCellUpdate={handleCellUpdate}
                  />
                </CardContent>
              </Card>
            )}

            {/* Raw JSON for debugging */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">抽出生データ</CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="max-h-[300px] overflow-auto rounded-md bg-muted p-4 text-xs font-mono">
                  {JSON.stringify(result.extracted_data, null, 2)}
                </pre>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
