"use client";

import { FileText, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Document, PdfType } from "@/types";

const pdfTypeLabels: Record<PdfType, string> = {
  text: "テキスト",
  image: "画像",
  mixed: "混在",
};

function formatFileSize(bytes: number | null) {
  if (bytes == null) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface DocumentCardProps {
  document: Document;
  onDelete: (doc: Document) => void;
}

export function DocumentCard({ document: doc, onDelete }: DocumentCardProps) {
  return (
    <div className="flex items-center justify-between rounded-md border p-3">
      <div className="flex items-center gap-3">
        <FileText className="h-5 w-5 text-muted-foreground" />
        <div>
          <p className="text-sm font-medium">{doc.file_name}</p>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{formatFileSize(doc.file_size)}</span>
            {doc.page_count && <span>{doc.page_count}ページ</span>}
            {doc.pdf_type && (
              <Badge variant="secondary" className="text-xs px-1.5 py-0">
                {pdfTypeLabels[doc.pdf_type]}
              </Badge>
            )}
          </div>
        </div>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 text-destructive hover:text-destructive"
        onClick={() => onDelete(doc)}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
