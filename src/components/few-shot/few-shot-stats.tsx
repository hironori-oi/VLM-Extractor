"use client";

import type { FewShotExample } from "@/types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  invoice: "請求書",
  delivery_note: "納品書",
  quotation: "見積書",
  purchase_order: "注文書",
  receipt: "領収書",
  other: "その他",
};

interface FewShotWithRelations extends FewShotExample {
  extraction_schemas?: { id: string; name: string } | null;
}

interface FewShotStatsProps {
  examples: FewShotWithRelations[];
}

export function FewShotStats({ examples }: FewShotStatsProps) {
  const activeCount = examples.filter((e) => e.is_active).length;
  const inactiveCount = examples.length - activeCount;

  // Count by document type
  const byType: Record<string, number> = {};
  for (const ex of examples) {
    const type = ex.document_type || "other";
    byType[type] = (byType[type] || 0) + 1;
  }

  // Count by schema
  const bySchema: Record<string, number> = {};
  for (const ex of examples) {
    const schemaName = ex.extraction_schemas?.name ?? ex.schema_id;
    bySchema[schemaName] = (bySchema[schemaName] || 0) + 1;
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            総数
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{examples.length}</div>
          <p className="text-xs text-muted-foreground">
            有効: {activeCount} / 無効: {inactiveCount}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            帳票種類別
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {Object.entries(byType).map(([type, count]) => (
              <div key={type} className="flex items-center justify-between text-sm">
                <span>{DOCUMENT_TYPE_LABELS[type] ?? type}</span>
                <span className="font-medium">{count}</span>
              </div>
            ))}
            {Object.keys(byType).length === 0 && (
              <p className="text-xs text-muted-foreground">データなし</p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            スキーマ別
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {Object.entries(bySchema).map(([schema, count]) => (
              <div key={schema} className="flex items-center justify-between text-sm">
                <span className="truncate max-w-[160px]">{schema}</span>
                <span className="font-medium">{count}</span>
              </div>
            ))}
            {Object.keys(bySchema).length === 0 && (
              <p className="text-xs text-muted-foreground">データなし</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
