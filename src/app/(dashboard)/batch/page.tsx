"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  FileStack,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BatchUploadDropzone } from "@/components/batch/batch-upload-dropzone";
import { BatchFileList } from "@/components/batch/batch-file-list";
import type { BatchFileItem } from "@/components/batch/batch-file-list";
import { BatchCreateForm } from "@/components/batch/batch-create-form";
import { useBatchJobs, useCreateBatchJob } from "@/hooks/use-batch-job";
import { useToast } from "@/hooks/use-toast";

export default function BatchPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { data: jobs, isLoading: jobsLoading } = useBatchJobs();
  const createBatchJob = useCreateBatchJob();

  const [files, setFiles] = useState<BatchFileItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const uploadedDocumentIds = files
    .filter((f) => f.status === "uploaded" && f.documentId)
    .map((f) => f.documentId!);

  const handleFilesSelected = useCallback(
    async (selectedFiles: File[]) => {
      // Add files to the list
      const newItems: BatchFileItem[] = selectedFiles.map((f) => ({
        id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
        fileName: f.name,
        fileSize: f.size,
        status: "pending" as const,
      }));
      setFiles((prev) => [...prev, ...newItems]);

      // Upload files
      setIsUploading(true);
      const formData = new FormData();
      for (const f of selectedFiles) {
        formData.append("file", f);
      }

      try {
        const res = await fetch("/api/documents/upload", {
          method: "POST",
          body: formData,
        });
        const json = await res.json();

        if (selectedFiles.length === 1 && json.data) {
          // Single file response
          setFiles((prev) =>
            prev.map((f) =>
              f.id === newItems[0].id
                ? { ...f, status: "uploaded", documentId: json.data.id }
                : f
            )
          );
        } else if (json.uploaded || json.failed) {
          // Batch response
          const uploadedMap = new Map<string, string>();
          const failedMap = new Map<string, string>();
          for (const u of json.uploaded ?? []) {
            uploadedMap.set(u.file_name, u.document_id);
          }
          for (const f of json.failed ?? []) {
            failedMap.set(f.file_name, f.error);
          }

          setFiles((prev) =>
            prev.map((f) => {
              if (!newItems.find((n) => n.id === f.id)) return f;
              const docId = uploadedMap.get(f.fileName);
              const error = failedMap.get(f.fileName);
              if (docId) {
                return { ...f, status: "uploaded", documentId: docId };
              } else if (error) {
                return { ...f, status: "error", error };
              }
              return f;
            })
          );
        } else if (!res.ok) {
          const errorMsg =
            json?.error?.message ?? "アップロードに失敗しました";
          setFiles((prev) =>
            prev.map((f) =>
              newItems.find((n) => n.id === f.id)
                ? { ...f, status: "error", error: errorMsg }
                : f
            )
          );
        }
      } catch {
        setFiles((prev) =>
          prev.map((f) =>
            newItems.find((n) => n.id === f.id)
              ? { ...f, status: "error", error: "ネットワークエラー" }
              : f
          )
        );
      } finally {
        setIsUploading(false);
      }
    },
    []
  );

  const handleRemoveFile = useCallback((id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const handleCreateBatch = useCallback(
    (schemaId: string) => {
      createBatchJob.mutate(
        {
          document_ids: uploadedDocumentIds,
          schema_id: schemaId,
        },
        {
          onSuccess: (job) => {
            toast({
              title: "バッチジョブを作成しました",
              description: `${uploadedDocumentIds.length}件のドキュメントを処理中...`,
            });
            setFiles([]);
            router.push(`/batch/${job.id}`);
          },
          onError: (err) => {
            toast({
              title: "エラー",
              description: err.message,
              variant: "destructive",
            });
          },
        }
      );
    },
    [uploadedDocumentIds, createBatchJob, toast, router]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">バッチ抽出</h1>
        <p className="text-muted-foreground">
          複数PDFを一括でアップロードし、まとめて抽出処理を実行します。
        </p>
      </div>

      {/* Upload section */}
      <div className="space-y-4">
        <BatchUploadDropzone
          onFilesSelected={handleFilesSelected}
          disabled={isUploading}
        />
        <BatchFileList
          files={files}
          onRemove={handleRemoveFile}
          disabled={isUploading}
        />
        {uploadedDocumentIds.length > 0 && (
          <BatchCreateForm
            documentIds={uploadedDocumentIds}
            onSubmit={handleCreateBatch}
            isSubmitting={createBatchJob.isPending}
          />
        )}
      </div>

      {/* Job history */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">ジョブ履歴</h2>
        {jobsLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            読み込み中...
          </div>
        ) : !jobs || jobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-8 text-center">
            <FileStack className="h-10 w-10 text-muted-foreground/40" />
            <p className="mt-3 text-sm text-muted-foreground">
              バッチジョブがありません。上のエリアからPDFをアップロードして開始してください。
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="flex items-center justify-between rounded-lg border p-4 hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <JobStatusIcon status={job.status} />
                  <div>
                    <p className="text-sm font-medium">
                      {job.total_documents}件のドキュメント
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(job.created_at).toLocaleString("ja-JP")}
                      {" -- "}
                      {jobStatusLabel(job.status)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {job.processed_documents}/{job.total_documents}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => router.push(`/batch/${job.id}`)}
                  >
                    <ArrowRight className="h-4 w-4" />
                    詳細
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function JobStatusIcon({ status }: { status: string }) {
  switch (status) {
    case "queued":
      return <Clock className="h-5 w-5 text-muted-foreground" />;
    case "running":
      return <Loader2 className="h-5 w-5 animate-spin text-primary" />;
    case "succeeded":
      return <CheckCircle className="h-5 w-5 text-green-500" />;
    case "partial":
      return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
    case "failed":
      return <XCircle className="h-5 w-5 text-destructive" />;
    case "cancelled":
      return <XCircle className="h-5 w-5 text-muted-foreground" />;
    default:
      return null;
  }
}

function jobStatusLabel(status: string): string {
  switch (status) {
    case "queued":
      return "待機中";
    case "running":
      return "実行中";
    case "succeeded":
      return "完了";
    case "partial":
      return "一部失敗";
    case "failed":
      return "失敗";
    case "cancelled":
      return "キャンセル済み";
    default:
      return status;
  }
}
