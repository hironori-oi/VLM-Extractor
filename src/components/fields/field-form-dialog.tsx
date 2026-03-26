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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MasterMatchingConfig } from "./master-matching-config";
import type {
  DataType,
  GroupType,
  MasterMatchType,
  ExtractionField,
  MasterDataset,
} from "@/types";

const dataTypeOptions: { value: DataType; label: string }[] = [
  { value: "text", label: "テキスト" },
  { value: "number", label: "数値" },
  { value: "date", label: "日付" },
  { value: "amount", label: "金額" },
  { value: "phone", label: "電話番号" },
  { value: "postal_code", label: "郵便番号" },
  { value: "email", label: "メール" },
  { value: "choice", label: "選択肢" },
];

const groupTypeOptions: { value: GroupType; label: string }[] = [
  { value: "header", label: "ヘッダー" },
  { value: "table", label: "テーブル" },
];

interface FieldFormData {
  display_name: string;
  field_key: string;
  data_type: DataType;
  group_type: GroupType;
  is_required: boolean;
  description: string;
  master_matching_enabled: boolean;
  master_dataset_id: string | null;
  master_match_type: MasterMatchType;
}

interface FieldFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: FieldFormData) => void;
  isSubmitting?: boolean;
  field?: ExtractionField | null;
  mode?: "create" | "edit";
  masterDatasets: MasterDataset[];
  isLoadingDatasets?: boolean;
}

const defaultFormData: FieldFormData = {
  display_name: "",
  field_key: "",
  data_type: "text",
  group_type: "header",
  is_required: false,
  description: "",
  master_matching_enabled: false,
  master_dataset_id: null,
  master_match_type: "exact",
};

export function FieldFormDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting = false,
  field,
  mode = "create",
  masterDatasets,
  isLoadingDatasets = false,
}: FieldFormDialogProps) {
  const [formData, setFormData] = useState<FieldFormData>(defaultFormData);

  useEffect(() => {
    if (open && field && mode === "edit") {
      setFormData({
        display_name: field.display_name,
        field_key: field.field_key,
        data_type: field.data_type,
        group_type: field.group_type,
        is_required: field.is_required,
        description: field.description ?? "",
        master_matching_enabled: field.master_matching_enabled,
        master_dataset_id: field.master_dataset_id,
        master_match_type: field.master_match_type,
      });
    } else if (open && mode === "create") {
      setFormData(defaultFormData);
    }
  }, [open, field, mode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.display_name.trim() || !formData.field_key.trim()) return;
    onSubmit(formData);
  };

  const handleFieldKeyChange = (value: string) => {
    const sanitized = value.replace(/[^a-zA-Z0-9_]/g, "");
    setFormData((prev) => ({ ...prev, field_key: sanitized }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px] max-h-[85vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {mode === "create" ? "フィールドを追加" : "フィールドを編集"}
            </DialogTitle>
            <DialogDescription>
              {mode === "create"
                ? "スキーマに新しいフィールドを追加します。"
                : "フィールドの設定を更新します。"}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="display-name">表示名</Label>
              <Input
                id="display-name"
                placeholder="会社名"
                value={formData.display_name}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    display_name: e.target.value,
                  }))
                }
                required
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="field-key">フィールドキー</Label>
              <Input
                id="field-key"
                placeholder="company_name"
                value={formData.field_key}
                onChange={(e) => handleFieldKeyChange(e.target.value)}
                required
                className="font-mono"
              />
              <p className="text-xs text-muted-foreground">
                英数字とアンダースコアのみ使用可能
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="data-type">データ型</Label>
                <Select
                  value={formData.data_type}
                  onValueChange={(v) =>
                    setFormData((prev) => ({
                      ...prev,
                      data_type: v as DataType,
                    }))
                  }
                >
                  <SelectTrigger id="data-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {dataTypeOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="group-type">グループ</Label>
                <Select
                  value={formData.group_type}
                  onValueChange={(v) =>
                    setFormData((prev) => ({
                      ...prev,
                      group_type: v as GroupType,
                    }))
                  }
                >
                  <SelectTrigger id="group-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {groupTypeOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="is-required"
                checked={formData.is_required}
                onCheckedChange={(checked) =>
                  setFormData((prev) => ({
                    ...prev,
                    is_required: checked === true,
                  }))
                }
              />
              <Label htmlFor="is-required">必須フィールド</Label>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="field-description">説明</Label>
              <Textarea
                id="field-description"
                placeholder="このフィールドの説明を入力"
                value={formData.description}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                rows={2}
              />
            </div>

            <MasterMatchingConfig
              enabled={formData.master_matching_enabled}
              onEnabledChange={(enabled) =>
                setFormData((prev) => ({
                  ...prev,
                  master_matching_enabled: enabled,
                }))
              }
              datasetId={formData.master_dataset_id}
              onDatasetIdChange={(id) =>
                setFormData((prev) => ({
                  ...prev,
                  master_dataset_id: id,
                }))
              }
              matchType={formData.master_match_type}
              onMatchTypeChange={(type) =>
                setFormData((prev) => ({
                  ...prev,
                  master_match_type: type,
                }))
              }
              datasets={masterDatasets}
              isLoadingDatasets={isLoadingDatasets}
            />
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
              disabled={
                !formData.display_name.trim() ||
                !formData.field_key.trim() ||
                isSubmitting
              }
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
