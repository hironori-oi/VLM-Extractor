"use client";

import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import type { ExtractionResult } from "@/types";

interface StepResultProps {
  result: ExtractionResult | null;
}

function ConfidenceBadge({ score }: { score: number }) {
  const percent = Math.round(score * 100);
  if (score >= 0.9) {
    return (
      <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-200">
        {percent}%
      </Badge>
    );
  }
  if (score >= 0.7) {
    return (
      <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100 dark:bg-yellow-900 dark:text-yellow-200">
        {percent}%
      </Badge>
    );
  }
  return (
    <Badge className="bg-red-100 text-red-800 hover:bg-red-100 dark:bg-red-900 dark:text-red-200">
      {percent}%
    </Badge>
  );
}

export function StepResult({ result }: StepResultProps) {
  const router = useRouter();

  if (!result) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center">
        <p className="text-sm text-muted-foreground">
          抽出結果がありません
        </p>
      </div>
    );
  }

  const data = result.corrected_data ?? result.extracted_data;
  const entries = Object.entries(data);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">抽出結果プレビュー</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>フィールド</TableHead>
                <TableHead>値</TableHead>
                <TableHead>信頼度</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map(([key, value]) => (
                <TableRow key={key}>
                  <TableCell className="font-medium">{key}</TableCell>
                  <TableCell>{String(value)}</TableCell>
                  <TableCell>
                    {result.confidence_scores[key] != null ? (
                      <ConfidenceBadge
                        score={result.confidence_scores[key]}
                      />
                    ) : (
                      "-"
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={() => router.push(`/results/${result.id}`)}>
          <ExternalLink className="h-4 w-4" />
          詳細画面へ
        </Button>
      </div>
    </div>
  );
}
