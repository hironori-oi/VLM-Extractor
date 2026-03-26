"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3 } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

interface SchemaAccuracy {
  schema_id: string;
  schema_name: string;
  avg_confidence: number;
  correction_rate: number;
  extraction_count: number;
}

interface FieldAccuracy {
  field_key: string;
  display_name: string;
  avg_confidence: number;
  correction_count: number;
  extraction_count: number;
}

interface AccuracyData {
  period: string;
  overall: {
    avg_confidence: number;
    correction_rate: number;
    total_extractions: number;
  };
  by_schema: SchemaAccuracy[];
  by_field: FieldAccuracy[];
}

function confidenceBadgeVariant(
  confidence: number
): "default" | "secondary" | "destructive" | "outline" {
  if (confidence >= 0.8) return "default";
  if (confidence >= 0.6) return "secondary";
  return "destructive";
}

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function AccuracyStats() {
  const [period, setPeriod] = useState("30d");
  const [selectedSchemaId, setSelectedSchemaId] = useState<string | null>(null);

  const { data, isLoading } = useQuery<AccuracyData>({
    queryKey: ["accuracy-stats", period, selectedSchemaId],
    queryFn: async () => {
      const params = new URLSearchParams({ period });
      if (selectedSchemaId) {
        params.set("schema_id", selectedSchemaId);
      }
      const res = await fetch(`/api/stats/accuracy?${params}`);
      if (!res.ok) throw new Error("Failed to fetch accuracy stats");
      const json = await res.json();
      return json.data;
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-40" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[200px] w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!data || data.overall.total_extractions === 0) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <BarChart3 className="h-5 w-5 text-muted-foreground" />
          <CardTitle className="text-base">精度統計</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            抽出結果がまだありません。PDFを抽出すると精度統計が表示されます。
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-base">精度統計</CardTitle>
          </div>
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-[120px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">7日間</SelectItem>
              <SelectItem value="30d">30日間</SelectItem>
              <SelectItem value="90d">90日間</SelectItem>
              <SelectItem value="all">全期間</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Overall summary */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">平均信頼度</p>
            <p className="text-xl font-bold font-mono">
              {formatPercent(data.overall.avg_confidence)}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">修正率</p>
            <p className="text-xl font-bold font-mono">
              {formatPercent(data.overall.correction_rate)}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">総抽出数</p>
            <p className="text-xl font-bold font-mono">
              {data.overall.total_extractions}
            </p>
          </div>
        </div>

        {/* Schema-level accuracy */}
        {data.by_schema.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-medium">スキーマ別精度</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>スキーマ</TableHead>
                  <TableHead className="text-right">平均信頼度</TableHead>
                  <TableHead className="text-right">修正率</TableHead>
                  <TableHead className="text-right">抽出数</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.by_schema.map((schema) => (
                  <TableRow
                    key={schema.schema_id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() =>
                      setSelectedSchemaId(
                        selectedSchemaId === schema.schema_id
                          ? null
                          : schema.schema_id
                      )
                    }
                  >
                    <TableCell className="font-medium">
                      {schema.schema_name}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={confidenceBadgeVariant(schema.avg_confidence)}>
                        {formatPercent(schema.avg_confidence)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {formatPercent(schema.correction_rate)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {schema.extraction_count}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Field-level accuracy (when schema selected) */}
        {selectedSchemaId && data.by_field.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-medium">フィールド別精度</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>フィールド</TableHead>
                  <TableHead className="text-right">平均信頼度</TableHead>
                  <TableHead className="text-right">修正回数</TableHead>
                  <TableHead className="text-right">抽出回数</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.by_field.map((field) => (
                  <TableRow key={field.field_key}>
                    <TableCell className="font-medium">
                      {field.display_name}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={confidenceBadgeVariant(field.avg_confidence)}>
                        {formatPercent(field.avg_confidence)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {field.correction_count}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {field.extraction_count}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
