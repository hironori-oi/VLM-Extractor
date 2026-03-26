"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BatchProgress } from "@/components/batch/batch-progress";
import { BatchDocumentList } from "@/components/batch/batch-document-list";
import { BatchResultSummary } from "@/components/batch/batch-result-summary";
import { BatchActions } from "@/components/batch/batch-actions";
import {
  useBatchJob,
  useCancelBatchJob,
  useRetryBatchJob,
} from "@/hooks/use-batch-job";
import { useToast } from "@/hooks/use-toast";

export default function BatchJobDetailPage({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const { jobId } = use(params);
  const router = useRouter();
  const { toast } = useToast();
  const { data: job, isLoading } = useBatchJob(jobId);
  const cancelJob = useCancelBatchJob();
  const retryJob = useRetryBatchJob();

  const handleCancel = () => {
    cancelJob.mutate(jobId, {
      onSuccess: () => {
        toast({
          title: "キャンセルリクエストを送信しました",
          description: "処理中のドキュメントは完了まで続行されます。",
        });
      },
      onError: (err) => {
        toast({
          title: "エラー",
          description: err.message,
          variant: "destructive",
        });
      },
    });
  };

  const handleRetry = () => {
    retryJob.mutate(jobId, {
      onSuccess: (data) => {
        toast({
          title: "リトライを開始しました",
          description: `${data.retrying_count}件のドキュメントを再処理中...`,
        });
      },
      onError: (err) => {
        toast({
          title: "エラー",
          description: err.message,
          variant: "destructive",
        });
      },
    });
  };

  const handleExportCsv = async () => {
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batch_job_id: jobId,
          encoding: "utf-8-bom",
        }),
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      downloadBlob(blob, `batch_${jobId.slice(0, 8)}.csv`);
    } catch {
      toast({
        title: "エクスポートに失敗しました",
        variant: "destructive",
      });
    }
  };

  const handleExportExcel = async () => {
    try {
      const res = await fetch("/api/export/excel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batch_job_id: jobId,
          mode: "merged",
        }),
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      downloadBlob(blob, `batch_${jobId.slice(0, 8)}.xlsx`);
    } catch {
      toast({
        title: "エクスポートに失敗しました",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="text-center p-16">
        <p className="text-muted-foreground">
          バッチジョブが見つかりません。
        </p>
        <Button
          variant="ghost"
          className="mt-4"
          onClick={() => router.push("/batch")}
        >
          <ArrowLeft className="h-4 w-4" />
          バッチ一覧に戻る
        </Button>
      </div>
    );
  }

  const isFinished =
    job.status === "succeeded" ||
    job.status === "partial" ||
    job.status === "failed" ||
    job.status === "cancelled";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/batch")}
        >
          <ArrowLeft className="h-4 w-4" />
          バッチ一覧
        </Button>
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            バッチジョブ詳細
          </h1>
          <p className="text-xs text-muted-foreground">ID: {job.id}</p>
        </div>
      </div>

      {/* Progress */}
      <BatchProgress job={job} />

      {/* Result Summary (when finished) */}
      {isFinished && <BatchResultSummary job={job} />}

      {/* Actions */}
      <BatchActions
        job={job}
        onCancel={handleCancel}
        onRetry={handleRetry}
        onExportCsv={handleExportCsv}
        onExportExcel={handleExportExcel}
        isCancelling={cancelJob.isPending}
        isRetrying={retryJob.isPending}
      />

      {/* Document List */}
      <div className="space-y-2">
        <h2 className="text-sm font-medium">ドキュメント一覧</h2>
        <BatchDocumentList documents={job.documents ?? []} />
      </div>
    </div>
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
