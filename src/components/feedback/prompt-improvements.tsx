"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Lightbulb,
  Check,
  X,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

interface PromptImprovement {
  id: string;
  field_key: string;
  correction_type: string;
  occurrence_count: number;
  suggestion: string;
  detail: string;
  examples: Array<{
    raw_value: string | null;
    corrected_value: string | null;
  }>;
  status: "pending" | "approved" | "rejected";
}

interface PromptImprovementsProps {
  schemaId?: string;
}

function correctionTypeBadge(type: string) {
  switch (type) {
    case "format_error":
      return <Badge variant="secondary">書式エラー</Badge>;
    case "wrong_value":
      return <Badge variant="destructive">値の誤り</Badge>;
    case "missing":
      return <Badge variant="outline">欠落</Badge>;
    case "extra_field":
      return <Badge variant="outline">不要フィールド</Badge>;
    default:
      return <Badge variant="secondary">{type}</Badge>;
  }
}

function ImprovementCard({
  improvement,
  onApprove,
  onReject,
  isApplying,
}: {
  improvement: PromptImprovement;
  onApprove: () => void;
  onReject: () => void;
  isApplying: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-lg border p-4 space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-amber-500" />
            <span className="font-medium text-sm">{improvement.suggestion}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="font-mono">{improvement.field_key}</span>
            {correctionTypeBadge(improvement.correction_type)}
            <span>{improvement.occurrence_count}回発生</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-green-600"
            onClick={onApprove}
            disabled={isApplying}
            title="適用する"
          >
            <Check className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-red-600"
            onClick={onReject}
            disabled={isApplying}
            title="却下する"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">{improvement.detail}</p>

      {improvement.examples.length > 0 && (
        <div>
          <button
            type="button"
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
            修正例を{expanded ? "閉じる" : "表示"}
          </button>
          {expanded && (
            <div className="mt-2 space-y-1">
              {improvement.examples.map((ex, i) => (
                <div
                  key={i}
                  className="text-xs font-mono bg-muted px-2 py-1 rounded"
                >
                  <span className="text-red-600">
                    {ex.raw_value ?? "(空)"}
                  </span>
                  {" -> "}
                  <span className="text-green-600">
                    {ex.corrected_value ?? "(空)"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function PromptImprovements({ schemaId }: PromptImprovementsProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  const { data: improvements, isLoading } = useQuery<PromptImprovement[]>({
    queryKey: ["prompt-improvements", schemaId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (schemaId) params.set("schema_id", schemaId);
      const res = await fetch(`/api/feedback/improvements?${params}`);
      if (!res.ok) throw new Error("Failed to fetch improvements");
      const json = await res.json();
      return json.data ?? [];
    },
  });

  const applyMutation = useMutation({
    mutationFn: async (params: {
      field_key: string;
      suggestion: string;
      action: "approve" | "reject";
    }) => {
      const res = await fetch("/api/feedback/improvements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      if (!res.ok) throw new Error("Failed to apply improvement");
      return res.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      if (variables.action === "approve") {
        toast({ title: "改善提案を適用しました" });
      } else {
        toast({ title: "改善提案を却下しました" });
      }
    },
    onError: () => {
      toast({ title: "操作に失敗しました", variant: "destructive" });
    },
  });

  const handleAction = (
    improvement: PromptImprovement,
    action: "approve" | "reject"
  ) => {
    setDismissedIds((prev) => new Set(prev).add(improvement.id));
    applyMutation.mutate({
      field_key: improvement.field_key,
      suggestion: improvement.suggestion,
      action,
    });
  };

  const visibleImprovements = (improvements ?? []).filter(
    (imp) => !dismissedIds.has(imp.id)
  );

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[200px] w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-500" />
          <CardTitle className="text-base">プロンプト改善提案</CardTitle>
        </div>
        <CardDescription>
          修正パターンの分析に基づく自動改善提案。適用するとプロンプトテンプレートに反映されます。
        </CardDescription>
      </CardHeader>
      <CardContent>
        {visibleImprovements.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            現在、改善提案はありません。修正データが蓄積されると自動的に提案が生成されます。
          </p>
        ) : (
          <div className="space-y-3">
            {visibleImprovements.map((improvement) => (
              <ImprovementCard
                key={improvement.id}
                improvement={improvement}
                onApprove={() => handleAction(improvement, "approve")}
                onReject={() => handleAction(improvement, "reject")}
                isApplying={applyMutation.isPending}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
