"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { MasterRecord } from "@/types";

interface RecordFormData {
  value: string;
  aliases: string;
  metadata: string;
}

interface RecordFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: {
    value: string;
    aliases: string[] | null;
    metadata: Record<string, unknown> | null;
  }) => void;
  isSubmitting?: boolean;
  record?: MasterRecord | null;
  mode?: "create" | "edit";
}

export function RecordFormDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting = false,
  record,
  mode = "create",
}: RecordFormDialogProps) {
  const [formData, setFormData] = useState<RecordFormData>({
    value: "",
    aliases: "",
    metadata: "",
  });
  const [metadataError, setMetadataError] = useState<string | null>(null);

  useEffect(() => {
    if (open && record && mode === "edit") {
      setFormData({
        value: record.value,
        aliases: record.aliases?.join(", ") ?? "",
        metadata: record.metadata
          ? JSON.stringify(record.metadata, null, 2)
          : "",
      });
    } else if (open && mode === "create") {
      setFormData({ value: "", aliases: "", metadata: "" });
    }
    setMetadataError(null);
  }, [open, record, mode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.value.trim()) return;

    let parsedMetadata: Record<string, unknown> | null = null;
    if (formData.metadata.trim()) {
      try {
        parsedMetadata = JSON.parse(formData.metadata.trim());
        setMetadataError(null);
      } catch {
        setMetadataError("JSON形式が正しくありません");
        return;
      }
    }

    const aliases = formData.aliases.trim()
      ? formData.aliases
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean)
      : null;

    onSubmit({
      value: formData.value.trim(),
      aliases: aliases && aliases.length > 0 ? aliases : null,
      metadata: parsedMetadata,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {mode === "create" ? "レコードを追加" : "レコードを編集"}
            </DialogTitle>
            <DialogDescription>
              {mode === "create"
                ? "マスタデータに新しいレコードを追加します。"
                : "レコードの内容を更新します。"}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="record-value">値</Label>
              <Input
                id="record-value"
                placeholder="株式会社サンプル"
                value={formData.value}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, value: e.target.value }))
                }
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="record-aliases">
                エイリアス（カンマ区切り）
              </Label>
              <Input
                id="record-aliases"
                placeholder="(株)サンプル, サンプル社"
                value={formData.aliases}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, aliases: e.target.value }))
                }
              />
              <p className="text-xs text-muted-foreground">
                照合時に代替名として使われます
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="record-metadata">メタデータ（JSON）</Label>
              <Textarea
                id="record-metadata"
                placeholder='{"code": "001", "category": "取引先"}'
                value={formData.metadata}
                onChange={(e) => {
                  setFormData((prev) => ({
                    ...prev,
                    metadata: e.target.value,
                  }));
                  setMetadataError(null);
                }}
                rows={3}
                className="font-mono text-xs"
              />
              {metadataError && (
                <p className="text-xs text-destructive">{metadataError}</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              キャンセル
            </Button>
            <Button
              type="submit"
              disabled={!formData.value.trim() || isSubmitting}
            >
              {isSubmitting
                ? "保存中..."
                : mode === "create"
                  ? "追加"
                  : "更新"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
