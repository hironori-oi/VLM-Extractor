"use client";

import type { FeedbackStats } from "@/hooks/use-feedback-stats";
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

const CORRECTION_TYPE_LABELS: Record<string, string> = {
  wrong_value: "値の誤り",
  missing: "欠損値",
  format_error: "形式エラー",
  extra_field: "不要フィールド",
};

interface CorrectionStatsProps {
  stats: FeedbackStats;
}

export function CorrectionStats({ stats }: CorrectionStatsProps) {
  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              総修正数
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total_corrections}</div>
          </CardContent>
        </Card>

        {Object.entries(CORRECTION_TYPE_LABELS).map(([type, label]) => (
          <Card key={type}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stats.by_type[type] ?? 0}
              </div>
              {stats.total_corrections > 0 && (
                <p className="text-xs text-muted-foreground">
                  {(
                    ((stats.by_type[type] ?? 0) / stats.total_corrections) *
                    100
                  ).toFixed(1)}
                  %
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Top fields table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            フィールド別修正頻度 TOP10
          </CardTitle>
        </CardHeader>
        <CardContent>
          {stats.top_fields.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              修正ログがありません。
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>フィールド</TableHead>
                  <TableHead className="text-right">修正回数</TableHead>
                  <TableHead>修正種別の内訳</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.top_fields.map((field) => (
                  <TableRow key={field.field_key}>
                    <TableCell className="font-medium">
                      {field.field_key}
                    </TableCell>
                    <TableCell className="text-right">{field.total}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(field.by_type).map(([type, count]) => (
                          <Badge
                            key={type}
                            variant="outline"
                            className="text-xs"
                          >
                            {CORRECTION_TYPE_LABELS[type] ?? type}: {count}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
