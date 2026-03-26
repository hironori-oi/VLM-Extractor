"use client";

import {
  CheckCircle,
  XCircle,
  Clock,
  Timer,
} from "lucide-react";
import type { BatchJob } from "@/types";

interface BatchResultSummaryProps {
  job: BatchJob;
}

export function BatchResultSummary({ job }: BatchResultSummaryProps) {
  const succeededCount = job.processed_documents - job.failed_documents;
  const duration = getDuration(job);

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      <SummaryCard
        icon={<CheckCircle className="h-5 w-5 text-green-500" />}
        label="成功"
        value={succeededCount}
      />
      <SummaryCard
        icon={<XCircle className="h-5 w-5 text-destructive" />}
        label="失敗"
        value={job.failed_documents}
      />
      <SummaryCard
        icon={<Clock className="h-5 w-5 text-muted-foreground" />}
        label="合計"
        value={job.total_documents}
      />
      <SummaryCard
        icon={<Timer className="h-5 w-5 text-muted-foreground" />}
        label="処理時間"
        value={duration}
        isText
      />
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  isText = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  isText?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border p-3">
      {icon}
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={isText ? "text-sm font-medium" : "text-lg font-bold"}>
          {isText ? value : `${value}件`}
        </p>
      </div>
    </div>
  );
}

function getDuration(job: BatchJob): string {
  if (!job.started_at) return "-";
  const start = new Date(job.started_at).getTime();
  const end = job.completed_at
    ? new Date(job.completed_at).getTime()
    : Date.now();
  const seconds = Math.round((end - start) / 1000);
  if (seconds < 60) return `${seconds}秒`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}分${remainingSeconds}秒`;
}
