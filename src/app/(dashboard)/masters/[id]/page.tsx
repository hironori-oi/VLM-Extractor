"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RecordTable } from "@/components/masters/record-table";
import { RecordFormDialog } from "@/components/masters/record-form-dialog";
import { CsvImportDialog } from "@/components/masters/csv-import-dialog";
import { CsvExportButton } from "@/components/masters/csv-export-button";
import { useToast } from "@/hooks/use-toast";
import type { MasterDataset, MasterRecord } from "@/types";

export default function MasterDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const datasetId = params.id as string;

  const [page, setPage] = useState(1);
  const pageSize = 50;

  const [recordDialogOpen, setRecordDialogOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MasterRecord | null>(null);
  const [deleteRecordTarget, setDeleteRecordTarget] =
    useState<MasterRecord | null>(null);
  const [csvImportOpen, setCsvImportOpen] = useState(false);

  const { data: dataset, isLoading: isLoadingDataset } =
    useQuery<MasterDataset>({
      queryKey: ["masters", datasetId],
      queryFn: async () => {
        const res = await fetch(`/api/masters/${datasetId}`);
        if (!res.ok) throw new Error("Failed to fetch dataset");
        const json = await res.json();
        return json.data;
      },
    });

  const { data: recordsData, isLoading: isLoadingRecords } = useQuery<{
    data: MasterRecord[];
    pagination: { total: number; limit: number; offset: number };
  }>({
    queryKey: ["master-records", datasetId, page],
    queryFn: async () => {
      const offset = (page - 1) * pageSize;
      const res = await fetch(
        `/api/masters/${datasetId}/records?limit=${pageSize}&offset=${offset}`
      );
      if (!res.ok) throw new Error("Failed to fetch records");
      return res.json();
    },
  });

  const createRecordMutation = useMutation({
    mutationFn: async (data: {
      value: string;
      aliases: string[] | null;
      metadata: Record<string, unknown> | null;
    }) => {
      const res = await fetch(`/api/masters/${datasetId}/records`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create record");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["master-records", datasetId],
      });
      setRecordDialogOpen(false);
      toast({ title: "レコードを追加しました" });
    },
    onError: () => {
      toast({
        title: "レコードの追加に失敗しました",
        variant: "destructive",
      });
    },
  });

  const updateRecordMutation = useMutation({
    mutationFn: async (data: {
      id: string;
      value: string;
      aliases: string[] | null;
      metadata: Record<string, unknown> | null;
    }) => {
      const { id, ...body } = data;
      const res = await fetch(
        `/api/masters/${datasetId}/records/${id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      if (!res.ok) throw new Error("Failed to update record");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["master-records", datasetId],
      });
      setEditingRecord(null);
      toast({ title: "レコードを更新しました" });
    },
    onError: () => {
      toast({
        title: "レコードの更新に失敗しました",
        variant: "destructive",
      });
    },
  });

  const deleteRecordMutation = useMutation({
    mutationFn: async (recordId: string) => {
      const res = await fetch(
        `/api/masters/${datasetId}/records/${recordId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to delete record");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["master-records", datasetId],
      });
      setDeleteRecordTarget(null);
      toast({ title: "レコードを削除しました" });
    },
    onError: () => {
      toast({
        title: "レコードの削除に失敗しました",
        variant: "destructive",
      });
    },
  });

  const importMutation = useMutation({
    mutationFn: async (
      rows: { value: string; aliases: string; metadata: string }[]
    ) => {
      // Reconstruct CSV from parsed rows for server-side processing
      const csvLines = ["value,aliases,metadata"];
      for (const row of rows) {
        csvLines.push(
          `"${row.value}","${row.aliases}","${row.metadata}"`
        );
      }
      const csvBlob = new Blob([csvLines.join("\n")], {
        type: "text/csv",
      });
      const formData = new FormData();
      formData.append("file", csvBlob, "import.csv");
      const res = await fetch(`/api/masters/${datasetId}/import`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("Failed to import");
      return res.json();
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({
        queryKey: ["master-records", datasetId],
      });
      setCsvImportOpen(false);
      toast({
        title: `${result.data?.imported ?? 0} 件のレコードをインポートしました`,
      });
    },
    onError: () => {
      toast({
        title: "CSVインポートに失敗しました",
        variant: "destructive",
      });
    },
  });

  return (
    <>
      <div className="mb-6">
        <Button
          variant="ghost"
          size="sm"
          className="mb-4"
          onClick={() => router.push("/masters")}
        >
          <ArrowLeft className="h-4 w-4" />
          マスタ一覧に戻る
        </Button>

        {isLoadingDataset ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-5 w-96" />
          </div>
        ) : dataset ? (
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {dataset.name}
            </h1>
            <p className="text-muted-foreground">
              {dataset.description || "説明なし"}
            </p>
          </div>
        ) : (
          <p className="text-muted-foreground">
            データセットが見つかりません
          </p>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">レコード一覧</CardTitle>
          <div className="flex gap-2">
            <CsvExportButton
              records={recordsData?.data ?? []}
              datasetName={dataset?.name ?? "master"}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCsvImportOpen(true)}
            >
              <Upload className="h-4 w-4" />
              CSVインポート
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditingRecord(null);
                setRecordDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              レコード追加
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <RecordTable
            records={recordsData?.data ?? []}
            isLoading={isLoadingRecords}
            onEdit={(record) => {
              setEditingRecord(record);
              setRecordDialogOpen(true);
            }}
            onDelete={(record) => setDeleteRecordTarget(record)}
            onAddNew={() => {
              setEditingRecord(null);
              setRecordDialogOpen(true);
            }}
            page={page}
            pageSize={pageSize}
            total={recordsData?.pagination?.total ?? 0}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      <RecordFormDialog
        open={recordDialogOpen}
        onOpenChange={(open) => {
          setRecordDialogOpen(open);
          if (!open) setEditingRecord(null);
        }}
        onSubmit={(data) => {
          if (editingRecord) {
            updateRecordMutation.mutate({ ...data, id: editingRecord.id });
          } else {
            createRecordMutation.mutate(data);
          }
        }}
        isSubmitting={
          createRecordMutation.isPending || updateRecordMutation.isPending
        }
        record={editingRecord}
        mode={editingRecord ? "edit" : "create"}
      />

      <CsvImportDialog
        open={csvImportOpen}
        onOpenChange={setCsvImportOpen}
        onImport={(rows) => importMutation.mutate(rows)}
        isImporting={importMutation.isPending}
      />

      <Dialog
        open={!!deleteRecordTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteRecordTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>レコードを削除</DialogTitle>
            <DialogDescription>
              レコード「{deleteRecordTarget?.value}
              」を削除しますか？この操作は取り消せません。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteRecordTarget(null)}
            >
              キャンセル
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteRecordTarget)
                  deleteRecordMutation.mutate(deleteRecordTarget.id);
              }}
              disabled={deleteRecordMutation.isPending}
            >
              {deleteRecordMutation.isPending ? "削除中..." : "削除"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
