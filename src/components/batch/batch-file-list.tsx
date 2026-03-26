"use client";

import { X, FileText, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface BatchFileItem {
  id: string;
  fileName: string;
  fileSize: number;
  status: "pending" | "uploading" | "uploaded" | "error";
  documentId?: string;
  error?: string;
}

interface BatchFileListProps {
  files: BatchFileItem[];
  onRemove: (id: string) => void;
  disabled?: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function BatchFileList({
  files,
  onRemove,
  disabled = false,
}: BatchFileListProps) {
  if (files.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">
          ファイル一覧 ({files.length}件)
        </p>
      </div>
      <div className="max-h-64 space-y-1 overflow-y-auto rounded-md border p-2">
        {files.map((file) => (
          <div
            key={file.id}
            className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted/50"
          >
            <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate">{file.fileName}</span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {formatFileSize(file.fileSize)}
            </span>
            <StatusIcon status={file.status} />
            {file.error && (
              <span className="shrink-0 text-xs text-destructive">
                {file.error}
              </span>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 shrink-0 p-0"
              onClick={() => onRemove(file.id)}
              disabled={disabled || file.status === "uploading"}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatusIcon({ status }: { status: BatchFileItem["status"] }) {
  switch (status) {
    case "uploading":
      return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />;
    case "uploaded":
      return <CheckCircle className="h-4 w-4 shrink-0 text-green-500" />;
    case "error":
      return <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />;
    default:
      return null;
  }
}
