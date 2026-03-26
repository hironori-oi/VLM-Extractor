"use client";

import {
  Clock,
  Loader2,
  CheckCircle,
  XCircle,
  FileText,
} from "lucide-react";
import type { BatchJobDocument } from "@/types";

interface BatchDocumentListProps {
  documents: (BatchJobDocument & {
    documents: {
      id: string;
      file_name: string;
      file_size: number | null;
      page_count: number | null;
    } | null;
  })[];
}

export function BatchDocumentList({ documents }: BatchDocumentListProps) {
  if (documents.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        ドキュメントがありません
      </p>
    );
  }

  return (
    <div className="space-y-1 rounded-md border">
      <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2 border-b px-3 py-2 text-xs font-medium text-muted-foreground">
        <span>ファイル名</span>
        <span>ステータス</span>
        <span>処理時間</span>
        <span>エラー</span>
      </div>
      <div className="max-h-96 overflow-y-auto">
        {documents.map((doc) => (
          <div
            key={doc.id}
            className="grid grid-cols-[1fr_auto_auto_auto] gap-2 border-b px-3 py-2 text-sm last:border-b-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="truncate">
                {doc.documents?.file_name ?? doc.document_id}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <StatusIcon status={doc.status} />
              <span className="text-xs">{statusLabel(doc.status)}</span>
            </div>
            <span className="text-xs text-muted-foreground">
              {doc.processing_time_ms
                ? `${(doc.processing_time_ms / 1000).toFixed(1)}s`
                : "-"}
            </span>
            <span className="max-w-[200px] truncate text-xs text-destructive">
              {doc.error_message ?? ""}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case "queued":
      return <Clock className="h-3.5 w-3.5 text-muted-foreground" />;
    case "processing":
      return <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />;
    case "succeeded":
      return <CheckCircle className="h-3.5 w-3.5 text-green-500" />;
    case "failed":
      return <XCircle className="h-3.5 w-3.5 text-destructive" />;
    default:
      return null;
  }
}

function statusLabel(status: string): string {
  switch (status) {
    case "queued":
      return "待機中";
    case "processing":
      return "処理中";
    case "succeeded":
      return "成功";
    case "failed":
      return "失敗";
    default:
      return status;
  }
}
