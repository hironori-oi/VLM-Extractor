"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { ExtractionSchema } from "@/types";

interface DeleteSchemaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schema: ExtractionSchema | null;
  onConfirm: () => void;
  isDeleting?: boolean;
}

export function DeleteSchemaDialog({
  open,
  onOpenChange,
  schema,
  onConfirm,
  isDeleting = false,
}: DeleteSchemaDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>スキーマを削除</DialogTitle>
          <DialogDescription>
            スキーマ「{schema?.name}
            」を削除しますか？この操作は取り消せません。関連するフィールド定義もすべて削除されます。
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            キャンセル
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? "削除中..." : "削除"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
