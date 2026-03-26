"use client";

import { Pencil, Trash2, List } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { MasterRecord } from "@/types";

interface RecordTableProps {
  records: MasterRecord[];
  isLoading: boolean;
  onEdit: (record: MasterRecord) => void;
  onDelete: (record: MasterRecord) => void;
  onAddNew: () => void;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

export function RecordTable({
  records,
  isLoading,
  onEdit,
  onDelete,
  onAddNew,
  page,
  pageSize,
  total,
  onPageChange,
}: RecordTableProps) {
  const totalPages = Math.ceil(total / pageSize);

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (records.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <List className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">
          レコードがありません
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">
          レコードを追加するか、CSVファイルからインポートしてください。
        </p>
        <button
          onClick={onAddNew}
          className="mt-4 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90"
        >
          レコードを追加
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>値</TableHead>
            <TableHead>エイリアス</TableHead>
            <TableHead>メタデータ</TableHead>
            <TableHead className="text-right">操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {records.map((record) => (
            <TableRow key={record.id}>
              <TableCell className="font-medium">{record.value}</TableCell>
              <TableCell>
                {record.aliases && record.aliases.length > 0 ? (
                  <span className="text-sm text-muted-foreground">
                    {record.aliases.join(", ")}
                  </span>
                ) : (
                  <span className="text-sm text-muted-foreground">-</span>
                )}
              </TableCell>
              <TableCell>
                {record.metadata ? (
                  <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">
                    {JSON.stringify(record.metadata).substring(0, 50)}
                    {JSON.stringify(record.metadata).length > 50 ? "..." : ""}
                  </code>
                ) : (
                  <span className="text-sm text-muted-foreground">-</span>
                )}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => onEdit(record)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => onDelete(record)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {total} 件中 {(page - 1) * pageSize + 1} -{" "}
            {Math.min(page * pageSize, total)} 件を表示
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              前へ
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              次へ
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
