"use client";

import type { FewShotExample } from "@/types";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  invoice: "請求書",
  delivery_note: "納品書",
  quotation: "見積書",
  purchase_order: "注文書",
  receipt: "領収書",
  other: "その他",
};

interface FewShotDetailDialogProps {
  example: (FewShotExample & {
    documents?: { id: string; file_name: string } | null;
    extraction_schemas?: { id: string; name: string } | null;
  }) | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FewShotDetailDialog({
  example,
  open,
  onOpenChange,
}: FewShotDetailDialogProps) {
  if (!example) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Few-shot 例 詳細</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">帳票種類</span>
              <p className="font-medium">
                {DOCUMENT_TYPE_LABELS[example.document_type] ?? example.document_type}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">ステータス</span>
              <div className="mt-1">
                <Badge variant={example.is_active ? "default" : "secondary"}>
                  {example.is_active ? "有効" : "無効"}
                </Badge>
              </div>
            </div>
            <div>
              <span className="text-muted-foreground">スキーマ</span>
              <p className="font-medium">
                {example.extraction_schemas?.name ?? example.schema_id}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">ドキュメント</span>
              <p className="font-medium">
                {example.documents?.file_name ?? example.document_id}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">作成日</span>
              <p className="font-medium">
                {new Date(example.created_at).toLocaleString("ja-JP")}
              </p>
            </div>
          </div>

          <div>
            <span className="text-sm text-muted-foreground">抽出データ</span>
            <pre className="mt-2 rounded-md bg-muted p-4 text-sm font-mono overflow-x-auto">
              {JSON.stringify(example.extraction_data, null, 2)}
            </pre>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
