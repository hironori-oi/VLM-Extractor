"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResultList } from "@/components/results/result-list";
import { useToast } from "@/hooks/use-toast";

type FilterType = "all" | "confirmed" | "unconfirmed";

interface ResultListItem {
  id: string;
  file_name: string;
  schema_name: string;
  created_at: string;
  avg_confidence: number;
  is_confirmed: boolean;
}

export default function ResultsPage() {
  const [filter, setFilter] = useState<FilterType>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: results = [], isLoading } = useQuery<ResultListItem[]>({
    queryKey: ["results", filter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filter !== "all") {
        params.set("status", filter);
      }
      const res = await fetch(`/api/results?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch results");
      const json = await res.json();
      const raw = json.data ?? [];
      return raw.map((r: Record<string, unknown>) => {
        const docs = r.documents as Record<string, unknown> | null;
        const schema = r.extraction_schemas as Record<string, unknown> | null;
        const scores = r.confidence_scores as Record<string, number> | null;
        const scoreValues = scores ? Object.values(scores) : [];
        const avg =
          scoreValues.length > 0
            ? scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length
            : 0;
        return {
          id: r.id,
          file_name: docs?.file_name ?? "不明",
          schema_name: schema?.name ?? "不明",
          created_at: r.created_at,
          avg_confidence: avg,
          is_confirmed: r.is_confirmed,
        };
      });
    },
  });

  const bulkConfirmMutation = useMutation({
    mutationFn: async (resultIds: string[]) => {
      const res = await fetch("/api/results/bulk-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ result_ids: resultIds }),
      });
      if (!res.ok) throw new Error("Failed to bulk confirm");
      return res.json();
    },
    onSuccess: (data) => {
      const count = data.data?.confirmed_count ?? 0;
      queryClient.invalidateQueries({ queryKey: ["results"] });
      setSelectedIds(new Set());
      toast({ title: `${count}件の結果を承認しました` });
    },
    onError: () => {
      toast({ title: "一括承認に失敗しました", variant: "destructive" });
    },
  });

  const handleSelectionChange = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(results.map((r) => r.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleBulkConfirm = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    bulkConfirmMutation.mutate(ids);
  };

  const filterOptions: { value: FilterType; label: string }[] = [
    { value: "all", label: "すべて" },
    { value: "confirmed", label: "確認済み" },
    { value: "unconfirmed", label: "未確認" },
  ];

  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            抽出結果
          </h1>
          <p className="text-muted-foreground">
            データ抽出の結果を確認・編集します。
          </p>
        </div>
      </div>

      <div className="mb-4 flex items-center justify-between">
        <div className="flex gap-2">
          {filterOptions.map((opt) => (
            <Button
              key={opt.value}
              variant={filter === opt.value ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter(opt.value)}
            >
              {opt.label}
            </Button>
          ))}
        </div>

        {selectedIds.size > 0 && (
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">
              {selectedIds.size}件選択中
            </span>
            <Button
              size="sm"
              onClick={handleBulkConfirm}
              disabled={bulkConfirmMutation.isPending}
            >
              <CheckCircle className="h-4 w-4" />
              {bulkConfirmMutation.isPending
                ? "承認中..."
                : "一括承認"}
            </Button>
          </div>
        )}
      </div>

      <ResultList
        results={results}
        isLoading={isLoading}
        selectedIds={selectedIds}
        onSelectionChange={handleSelectionChange}
        onSelectAll={handleSelectAll}
      />
    </>
  );
}
