"use client";

import { Ban, RotateCcw, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BatchJob } from "@/types";

interface BatchActionsProps {
  job: BatchJob;
  onCancel: () => void;
  onRetry: () => void;
  onExportCsv: () => void;
  onExportExcel: () => void;
  isCancelling?: boolean;
  isRetrying?: boolean;
  isExporting?: boolean;
}

export function BatchActions({
  job,
  onCancel,
  onRetry,
  onExportCsv,
  onExportExcel,
  isCancelling = false,
  isRetrying = false,
  isExporting = false,
}: BatchActionsProps) {
  const isRunning = job.status === "running" || job.status === "queued";
  const canRetry =
    job.status === "partial" ||
    job.status === "failed" ||
    job.status === "cancelled";
  const canExport =
    job.status === "succeeded" ||
    job.status === "partial";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {isRunning && (
        <Button
          variant="destructive"
          size="sm"
          onClick={onCancel}
          disabled={isCancelling}
        >
          <Ban className="h-4 w-4" />
          {isCancelling ? "キャンセル中..." : "キャンセル"}
        </Button>
      )}

      {canRetry && job.failed_documents > 0 && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          disabled={isRetrying}
        >
          <RotateCcw className="h-4 w-4" />
          {isRetrying
            ? "リトライ中..."
            : `失敗分をリトライ (${job.failed_documents}件)`}
        </Button>
      )}

      {canExport && (
        <>
          <Button
            variant="outline"
            size="sm"
            onClick={onExportCsv}
            disabled={isExporting}
          >
            <Download className="h-4 w-4" />
            CSV一括エクスポート
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onExportExcel}
            disabled={isExporting}
          >
            <Download className="h-4 w-4" />
            Excel一括エクスポート
          </Button>
        </>
      )}
    </div>
  );
}
