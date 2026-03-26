"use client";

import { useRouter } from "next/navigation";
import { ClipboardCheck, FileText } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfidenceBadge } from "./confidence-badge";

interface ResultListItem {
  id: string;
  file_name: string;
  schema_name: string;
  created_at: string;
  avg_confidence: number;
  is_confirmed: boolean;
}

interface ResultListProps {
  results: ResultListItem[];
  isLoading: boolean;
  selectedIds?: Set<string>;
  onSelectionChange?: (id: string, checked: boolean) => void;
  onSelectAll?: (checked: boolean) => void;
}

export function ResultList({
  results,
  isLoading,
  selectedIds,
  onSelectionChange,
  onSelectAll,
}: ResultListProps) {
  const router = useRouter();
  const showCheckboxes = !!onSelectionChange;

  const allSelected =
    results.length > 0 &&
    selectedIds !== undefined &&
    results.every((r) => selectedIds.has(r.id));

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <ClipboardCheck className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">
          抽出結果がありません
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">
          PDFからデータを抽出すると、ここに結果が表示されます。
        </p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {showCheckboxes && (
            <TableHead className="w-[40px]">
              <Checkbox
                checked={allSelected}
                onCheckedChange={(checked) =>
                  onSelectAll?.(checked === true)
                }
                aria-label="すべて選択"
              />
            </TableHead>
          )}
          <TableHead>ファイル名</TableHead>
          <TableHead>スキーマ</TableHead>
          <TableHead>抽出日</TableHead>
          <TableHead>信頼度平均</TableHead>
          <TableHead>確認状態</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {results.map((result) => (
          <TableRow
            key={result.id}
            className="cursor-pointer"
            onClick={() => router.push(`/results/${result.id}`)}
          >
            {showCheckboxes && (
              <TableCell
                onClick={(e) => e.stopPropagation()}
              >
                <Checkbox
                  checked={selectedIds?.has(result.id) ?? false}
                  onCheckedChange={(checked) =>
                    onSelectionChange?.(result.id, checked === true)
                  }
                  aria-label={`${result.file_name}を選択`}
                />
              </TableCell>
            )}
            <TableCell>
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{result.file_name}</span>
              </div>
            </TableCell>
            <TableCell>{result.schema_name}</TableCell>
            <TableCell>
              {new Date(result.created_at).toLocaleDateString("ja-JP")}
            </TableCell>
            <TableCell>
              <ConfidenceBadge score={result.avg_confidence} />
            </TableCell>
            <TableCell>
              {result.is_confirmed ? (
                <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-200">
                  確認済み
                </Badge>
              ) : (
                <Badge variant="outline">未確認</Badge>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
