"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DatasetList } from "@/components/masters/dataset-list";
import { CreateDatasetDialog } from "@/components/masters/create-dataset-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import type { MasterDataset } from "@/types";

interface DatasetWithCount extends MasterDataset {
  record_count?: number;
}

export default function MastersPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MasterDataset | null>(null);

  const { data: datasets = [], isLoading } = useQuery<DatasetWithCount[]>({
    queryKey: ["masters"],
    queryFn: async () => {
      const res = await fetch("/api/masters");
      if (!res.ok) throw new Error("Failed to fetch masters");
      const json = await res.json();
      return json.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; description: string }) => {
      const res = await fetch("/api/masters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create dataset");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["masters"] });
      setCreateOpen(false);
      toast({ title: "データセットを作成しました" });
    },
    onError: () => {
      toast({
        title: "データセットの作成に失敗しました",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/masters/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete dataset");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["masters"] });
      setDeleteTarget(null);
      toast({ title: "データセットを削除しました" });
    },
    onError: () => {
      toast({
        title: "データセットの削除に失敗しました",
        variant: "destructive",
      });
    },
  });

  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            マスタ管理
          </h1>
          <p className="text-muted-foreground">
            照合・バリデーション用のマスタデータセットを管理します。
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          新規作成
        </Button>
      </div>

      <DatasetList
        datasets={datasets}
        isLoading={isLoading}
        onEdit={(dataset) => router.push(`/masters/${dataset.id}`)}
        onDelete={(dataset) => setDeleteTarget(dataset)}
        onClick={(dataset) => router.push(`/masters/${dataset.id}`)}
        onCreateNew={() => setCreateOpen(true)}
      />

      <CreateDatasetDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSubmit={(data) => createMutation.mutate(data)}
        isSubmitting={createMutation.isPending}
        mode="create"
      />

      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>データセットを削除</DialogTitle>
            <DialogDescription>
              データセット「{deleteTarget?.name}
              」を削除しますか？関連するすべてのレコードも削除されます。この操作は取り消せません。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              キャンセル
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
              }}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "削除中..." : "削除"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
