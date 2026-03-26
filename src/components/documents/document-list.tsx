"use client";

import { Trash2, FileText, FolderOpen } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { Document, PdfType } from "@/types";

const pdfTypeLabels: Record<PdfType, string> = {
  text: "テキスト",
  image: "画像",
  mixed: "混在",
};

interface DocumentListProps {
  documents: Document[];
  isLoading: boolean;
  onDelete: (doc: Document) => void;
}

function formatFileSize(bytes: number | null) {
  if (bytes == null) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentList({
  documents,
  isLoading,
  onDelete,
}: DocumentListProps) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <FolderOpen className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">
          ドキュメントがありません
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">
          PDFファイルをアップロードしてください。
        </p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>ファイル名</TableHead>
          <TableHead>サイズ</TableHead>
          <TableHead>ページ数</TableHead>
          <TableHead>PDF種類</TableHead>
          <TableHead>アップロード日</TableHead>
          <TableHead className="text-right">操作</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {documents.map((doc) => (
          <TableRow key={doc.id}>
            <TableCell>
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{doc.file_name}</span>
              </div>
            </TableCell>
            <TableCell>{formatFileSize(doc.file_size)}</TableCell>
            <TableCell>{doc.page_count ?? "-"}</TableCell>
            <TableCell>
              {doc.pdf_type ? (
                <Badge variant="secondary">
                  {pdfTypeLabels[doc.pdf_type]}
                </Badge>
              ) : (
                "-"
              )}
            </TableCell>
            <TableCell>
              {new Date(doc.created_at).toLocaleDateString("ja-JP")}
            </TableCell>
            <TableCell className="text-right">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={() => onDelete(doc)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
