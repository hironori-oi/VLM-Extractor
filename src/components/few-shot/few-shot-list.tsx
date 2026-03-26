"use client";

import { useState } from "react";
import type { FewShotExample } from "@/types";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Eye, Trash2 } from "lucide-react";
import { FewShotDetailDialog } from "./few-shot-detail-dialog";

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  invoice: "請求書",
  delivery_note: "納品書",
  quotation: "見積書",
  purchase_order: "注文書",
  receipt: "領収書",
  other: "その他",
};

interface FewShotWithRelations extends FewShotExample {
  documents?: { id: string; file_name: string } | null;
  extraction_schemas?: { id: string; name: string } | null;
}

interface FewShotListProps {
  examples: FewShotWithRelations[];
  onToggleActive: (id: string, isActive: boolean) => void;
  onDelete: (id: string) => void;
  isToggling?: boolean;
  isDeleting?: boolean;
}

export function FewShotList({
  examples,
  onToggleActive,
  onDelete,
  isToggling,
  isDeleting,
}: FewShotListProps) {
  const [selectedExample, setSelectedExample] = useState<FewShotWithRelations | null>(null);

  if (examples.length === 0) {
    return (
      <div className="rounded-md border p-8 text-center">
        <p className="text-muted-foreground">
          Few-shot 例がありません。結果を承認すると自動的に蓄積されます。
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>スキーマ</TableHead>
              <TableHead>帳票種類</TableHead>
              <TableHead>ドキュメント</TableHead>
              <TableHead>作成日</TableHead>
              <TableHead>有効</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {examples.map((example) => (
              <TableRow key={example.id}>
                <TableCell className="font-medium">
                  {example.extraction_schemas?.name ?? "-"}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">
                    {DOCUMENT_TYPE_LABELS[example.document_type] ?? example.document_type}
                  </Badge>
                </TableCell>
                <TableCell className="max-w-[200px] truncate">
                  {example.documents?.file_name ?? "-"}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {new Date(example.created_at).toLocaleDateString("ja-JP")}
                </TableCell>
                <TableCell>
                  <Switch
                    checked={example.is_active}
                    onCheckedChange={(checked) =>
                      onToggleActive(example.id, checked)
                    }
                    disabled={isToggling}
                  />
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setSelectedExample(example)}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onDelete(example.id)}
                      disabled={isDeleting}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <FewShotDetailDialog
        example={selectedExample}
        open={!!selectedExample}
        onOpenChange={(open) => {
          if (!open) setSelectedExample(null);
        }}
      />
    </>
  );
}
