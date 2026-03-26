"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSchemas } from "@/hooks/use-schemas";

interface BatchCreateFormProps {
  documentIds: string[];
  onSubmit: (schemaId: string) => void;
  isSubmitting?: boolean;
}

export function BatchCreateForm({
  documentIds,
  onSubmit,
  isSubmitting = false,
}: BatchCreateFormProps) {
  const [schemaId, setSchemaId] = useState<string>("");
  const { data: schemas, isLoading: schemasLoading } = useSchemas();

  const canSubmit =
    documentIds.length > 0 && schemaId !== "" && !isSubmitting;

  const handleSubmit = () => {
    if (canSubmit) {
      onSubmit(schemaId);
    }
  };

  return (
    <div className="space-y-4 rounded-lg border p-4">
      <h3 className="text-sm font-medium">バッチ抽出設定</h3>

      <div className="space-y-2">
        <label className="text-sm text-muted-foreground">
          抽出スキーマ
        </label>
        <Select value={schemaId} onValueChange={setSchemaId}>
          <SelectTrigger>
            <SelectValue placeholder="スキーマを選択..." />
          </SelectTrigger>
          <SelectContent>
            {schemasLoading && (
              <SelectItem value="_loading" disabled>
                読み込み中...
              </SelectItem>
            )}
            {schemas?.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
            {!schemasLoading && (!schemas || schemas.length === 0) && (
              <SelectItem value="_none" disabled>
                スキーマがありません
              </SelectItem>
            )}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          対象ドキュメント: {documentIds.length}件
        </p>
        <Button onClick={handleSubmit} disabled={!canSubmit}>
          <Play className="h-4 w-4" />
          {isSubmitting ? "作成中..." : "バッチ抽出を開始"}
        </Button>
      </div>
    </div>
  );
}
