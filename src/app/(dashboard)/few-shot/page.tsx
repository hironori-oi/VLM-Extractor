"use client";

import { useState } from "react";
import { useFewShotExamples, useToggleFewShotActive, useDeleteFewShot } from "@/hooks/use-few-shot";
import { FewShotList } from "@/components/few-shot/few-shot-list";
import { FewShotStats } from "@/components/few-shot/few-shot-stats";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const DOCUMENT_TYPES = [
  { value: "all", label: "全て" },
  { value: "invoice", label: "請求書" },
  { value: "delivery_note", label: "納品書" },
  { value: "quotation", label: "見積書" },
  { value: "purchase_order", label: "注文書" },
  { value: "receipt", label: "領収書" },
  { value: "other", label: "その他" },
];

export default function FewShotPage() {
  const { toast } = useToast();
  const [documentTypeFilter, setDocumentTypeFilter] = useState("all");
  const [showInactive, setShowInactive] = useState(false);

  const { data: examples, isLoading } = useFewShotExamples({
    documentType: documentTypeFilter !== "all" ? documentTypeFilter : undefined,
    activeOnly: !showInactive,
  });

  const toggleMutation = useToggleFewShotActive();
  const deleteMutation = useDeleteFewShot();

  const handleToggleActive = (id: string, isActive: boolean) => {
    toggleMutation.mutate(
      { id, isActive },
      {
        onSuccess: () =>
          toast({ title: isActive ? "有効化しました" : "無効化しました" }),
        onError: () =>
          toast({ title: "更新に失敗しました", variant: "destructive" }),
      }
    );
  };

  const handleDelete = (id: string) => {
    if (!confirm("この Few-shot 例を削除しますか?")) return;
    deleteMutation.mutate(id, {
      onSuccess: () => toast({ title: "削除しました" }),
      onError: () =>
        toast({ title: "削除に失敗しました", variant: "destructive" }),
    });
  };

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          Few-shot ライブラリ
        </h1>
        <p className="text-muted-foreground">
          承認済み抽出結果から蓄積されたFew-shot例を管理します。
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-[100px] w-full" />
          <Skeleton className="h-[300px] w-full" />
        </div>
      ) : (
        <div className="space-y-6">
          <FewShotStats examples={examples ?? []} />

          <div className="flex items-center gap-4">
            <Select
              value={documentTypeFilter}
              onValueChange={setDocumentTypeFilter}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="帳票種類" />
              </SelectTrigger>
              <SelectContent>
                {DOCUMENT_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="rounded border"
              />
              無効な例も表示
            </label>
          </div>

          <FewShotList
            examples={examples ?? []}
            onToggleActive={handleToggleActive}
            onDelete={handleDelete}
            isToggling={toggleMutation.isPending}
            isDeleting={deleteMutation.isPending}
          />
        </div>
      )}
    </>
  );
}
