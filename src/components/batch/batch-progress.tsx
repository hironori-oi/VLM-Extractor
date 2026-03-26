"use client";

import type { BatchJob } from "@/types";

interface BatchProgressProps {
  job: BatchJob;
}

export function BatchProgress({ job }: BatchProgressProps) {
  const total = job.total_documents;
  const processed = job.processed_documents;
  const percentage = total > 0 ? Math.round((processed / total) * 100) : 0;

  const isRunning = job.status === "running";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span>
          処理状況: {processed} / {total} ドキュメント
        </span>
        <span className="font-medium">{percentage}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isRunning ? "bg-primary" : job.status === "succeeded" ? "bg-green-500" : "bg-destructive"
          }`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      {isRunning && processed > 0 && (
        <p className="text-xs text-muted-foreground">
          処理中... 残り {total - processed} ドキュメント
        </p>
      )}
    </div>
  );
}
