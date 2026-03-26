"use client";

import { useRouter } from "next/navigation";
import { FileText, ArrowRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfidenceBadge } from "@/components/results/confidence-badge";

interface RecentResult {
  id: string;
  file_name: string;
  schema_name: string;
  created_at: string;
  avg_confidence: number;
  is_confirmed: boolean;
}

interface RecentResultsProps {
  results: RecentResult[];
  isLoading: boolean;
}

export function RecentResults({ results, isLoading }: RecentResultsProps) {
  const router = useRouter();

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">最近の抽出結果</CardTitle>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/results")}
        >
          すべて表示
          <ArrowRight className="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : results.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4">
            まだ抽出結果がありません。PDFをアップロードしてデータ抽出を実行しましょう。
          </p>
        ) : (
          <div className="space-y-3">
            {results.map((result) => (
              <div
                key={result.id}
                className="flex items-center justify-between rounded-md border p-3 cursor-pointer hover:bg-muted/50 transition-colors"
                onClick={() => router.push(`/results/${result.id}`)}
              >
                <div className="flex items-center gap-3">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">{result.file_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {result.schema_name} -{" "}
                      {new Date(result.created_at).toLocaleDateString("ja-JP")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <ConfidenceBadge score={result.avg_confidence} />
                  {result.is_confirmed ? (
                    <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-200 text-xs">
                      確認済み
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-xs">
                      未確認
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
