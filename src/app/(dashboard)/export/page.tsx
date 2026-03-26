"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Download, Loader2, FileText } from "lucide-react";

interface ResultRow {
  id: string;
  document_id: string;
  schema_id: string;
  page_number: number;
  is_confirmed: boolean;
  created_at: string;
  documents: { file_name: string } | null;
  extraction_schemas: { name: string } | null;
}

interface SchemaOption {
  id: string;
  name: string;
}

interface PaginationInfo {
  total: number;
  limit: number;
  offset: number;
}

type Encoding = "utf-8-bom" | "utf-8" | "shift-jis";

export default function ExportPage() {
  const [results, setResults] = useState<ResultRow[]>([]);
  const [schemas, setSchemas] = useState<SchemaOption[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    total: 0,
    limit: 50,
    offset: 0,
  });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Filters
  const [schemaFilter, setSchemaFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Export settings
  const [encoding, setEncoding] = useState<Encoding>("utf-8-bom");

  const fetchSchemas = useCallback(async () => {
    try {
      const res = await fetch("/api/schemas");
      if (res.ok) {
        const json = await res.json();
        setSchemas(
          (json.data ?? []).map((s: { id: string; name: string }) => ({
            id: s.id,
            name: s.name,
          }))
        );
      }
    } catch {
      // Schema fetch failure is non-critical
    }
  }, []);

  const fetchResults = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit: String(pagination.limit),
        offset: String(pagination.offset),
        status: "all",
      });
      if (schemaFilter && schemaFilter !== "all") {
        params.set("schema_id", schemaFilter);
      }
      const res = await fetch(`/api/results?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        let data: ResultRow[] = json.data ?? [];

        // Client-side date filtering
        if (dateFrom) {
          data = data.filter(
            (r) => new Date(r.created_at) >= new Date(dateFrom)
          );
        }
        if (dateTo) {
          const toDate = new Date(dateTo);
          toDate.setHours(23, 59, 59, 999);
          data = data.filter((r) => new Date(r.created_at) <= toDate);
        }

        setResults(data);
        setPagination((prev) => ({
          ...prev,
          total: json.pagination?.total ?? 0,
        }));
      }
    } catch {
      // Fetch failure handled by empty results
    } finally {
      setLoading(false);
    }
  }, [schemaFilter, dateFrom, dateTo, pagination.limit, pagination.offset]);

  useEffect(() => {
    fetchSchemas();
  }, [fetchSchemas]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === results.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(results.map((r) => r.id)));
    }
  };

  const handleExport = async () => {
    if (selectedIds.size === 0) return;
    setExporting(true);
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          result_ids: Array.from(selectedIds),
          encoding,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.error?.message ?? "エクスポートに失敗しました");
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `export_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      alert("エクスポート中にエラーが発生しました");
    } finally {
      setExporting(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("ja-JP", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          エクスポート
        </h1>
        <p className="text-muted-foreground">
          抽出結果を選択してCSVファイルにエクスポートします。
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">フィルタ</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label>スキーマ</Label>
              <Select value={schemaFilter} onValueChange={setSchemaFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="全て" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全て</SelectItem>
                  {schemas.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>開始日</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>終了日</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>エンコーディング</Label>
              <Select
                value={encoding}
                onValueChange={(v) => setEncoding(v as Encoding)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="utf-8-bom">UTF-8 BOM</SelectItem>
                  <SelectItem value="utf-8">UTF-8</SelectItem>
                  <SelectItem value="shift-jis">Shift_JIS</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Export actions */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {selectedIds.size > 0
            ? `${selectedIds.size}件選択中`
            : `${results.length}件の結果`}
        </p>
        <Button
          onClick={handleExport}
          disabled={selectedIds.size === 0 || exporting}
        >
          {exporting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Download className="mr-2 h-4 w-4" />
          )}
          CSVエクスポート ({selectedIds.size}件)
        </Button>
      </div>

      {/* Results table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : results.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <FileText className="mb-2 h-8 w-8" />
              <p>結果が見つかりません</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={
                        results.length > 0 &&
                        selectedIds.size === results.length
                      }
                      onCheckedChange={toggleSelectAll}
                      aria-label="全て選択"
                    />
                  </TableHead>
                  <TableHead>ファイル名</TableHead>
                  <TableHead>スキーマ</TableHead>
                  <TableHead className="text-center">ページ</TableHead>
                  <TableHead className="text-center">ステータス</TableHead>
                  <TableHead>作成日時</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((result) => (
                  <TableRow key={result.id}>
                    <TableCell>
                      <Checkbox
                        checked={selectedIds.has(result.id)}
                        onCheckedChange={() => toggleSelect(result.id)}
                        aria-label={`${result.documents?.file_name ?? result.document_id}を選択`}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      {result.documents?.file_name ?? "-"}
                    </TableCell>
                    <TableCell>
                      {result.extraction_schemas?.name ?? "-"}
                    </TableCell>
                    <TableCell className="text-center">
                      {result.page_number}
                    </TableCell>
                    <TableCell className="text-center">
                      {result.is_confirmed ? (
                        <Badge variant="default">承認済</Badge>
                      ) : (
                        <Badge variant="secondary">未承認</Badge>
                      )}
                    </TableCell>
                    <TableCell>{formatDate(result.created_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {pagination.total > pagination.limit && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={pagination.offset === 0}
            onClick={() =>
              setPagination((prev) => ({
                ...prev,
                offset: Math.max(0, prev.offset - prev.limit),
              }))
            }
          >
            前へ
          </Button>
          <span className="text-sm text-muted-foreground">
            {pagination.offset + 1} -{" "}
            {Math.min(pagination.offset + pagination.limit, pagination.total)} /{" "}
            {pagination.total}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={
              pagination.offset + pagination.limit >= pagination.total
            }
            onClick={() =>
              setPagination((prev) => ({
                ...prev,
                offset: prev.offset + prev.limit,
              }))
            }
          >
            次へ
          </Button>
        </div>
      )}
    </div>
  );
}
