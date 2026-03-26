"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { FieldList } from "@/components/fields/field-list";
import { FieldFormDialog } from "@/components/fields/field-form-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import type { ExtractionSchema, ExtractionField, MasterDataset } from "@/types";

export default function SchemaDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const schemaId = params.id as string;

  const [fieldDialogOpen, setFieldDialogOpen] = useState(false);
  const [editingField, setEditingField] = useState<ExtractionField | null>(
    null
  );
  const [deleteFieldTarget, setDeleteFieldTarget] =
    useState<ExtractionField | null>(null);

  const { data: schema, isLoading: isLoadingSchema } =
    useQuery<ExtractionSchema>({
      queryKey: ["schemas", schemaId],
      queryFn: async () => {
        const res = await fetch(`/api/schemas/${schemaId}`);
        if (!res.ok) throw new Error("Failed to fetch schema");
        const json = await res.json();
        return json.data;
      },
    });

  const { data: fields = [], isLoading: isLoadingFields } = useQuery<
    ExtractionField[]
  >({
    queryKey: ["fields", schemaId],
    queryFn: async () => {
      const res = await fetch(`/api/schemas/${schemaId}/fields`);
      if (!res.ok) throw new Error("Failed to fetch fields");
      const json = await res.json();
      return json.data ?? [];
    },
  });

  const { data: masterDatasets = [], isLoading: isLoadingDatasets } = useQuery<
    MasterDataset[]
  >({
    queryKey: ["masters"],
    queryFn: async () => {
      const res = await fetch("/api/masters");
      if (!res.ok) throw new Error("Failed to fetch masters");
      const json = await res.json();
      return json.data ?? [];
    },
  });

  const createFieldMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await fetch(`/api/schemas/${schemaId}/fields`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create field");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fields", schemaId] });
      setFieldDialogOpen(false);
      toast({ title: "フィールドを追加しました" });
    },
    onError: () => {
      toast({
        title: "フィールドの追加に失敗しました",
        variant: "destructive",
      });
    },
  });

  const updateFieldMutation = useMutation({
    mutationFn: async (data: Record<string, unknown> & { id: string }) => {
      const { id, ...body } = data;
      const res = await fetch(
        `/api/schemas/${schemaId}/fields/${id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      if (!res.ok) throw new Error("Failed to update field");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fields", schemaId] });
      setEditingField(null);
      toast({ title: "フィールドを更新しました" });
    },
    onError: () => {
      toast({
        title: "フィールドの更新に失敗しました",
        variant: "destructive",
      });
    },
  });

  const deleteFieldMutation = useMutation({
    mutationFn: async (fieldId: string) => {
      const res = await fetch(
        `/api/schemas/${schemaId}/fields/${fieldId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to delete field");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fields", schemaId] });
      setDeleteFieldTarget(null);
      toast({ title: "フィールドを削除しました" });
    },
    onError: () => {
      toast({
        title: "フィールドの削除に失敗しました",
        variant: "destructive",
      });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async (fieldIds: string[]) => {
      const res = await fetch(
        `/api/schemas/${schemaId}/fields/reorder`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ field_ids: fieldIds }),
        }
      );
      if (!res.ok) throw new Error("Failed to reorder fields");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fields", schemaId] });
    },
  });

  return (
    <>
      <div className="mb-6">
        <Button
          variant="ghost"
          size="sm"
          className="mb-4"
          onClick={() => router.push("/schemas")}
        >
          <ArrowLeft className="h-4 w-4" />
          スキーマ一覧に戻る
        </Button>

        {isLoadingSchema ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-5 w-96" />
          </div>
        ) : schema ? (
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {schema.name}
            </h1>
            <p className="text-muted-foreground">
              {schema.description || "説明なし"}
            </p>
          </div>
        ) : (
          <p className="text-muted-foreground">スキーマが見つかりません</p>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">フィールド定義</CardTitle>
          <Button
            size="sm"
            onClick={() => {
              setEditingField(null);
              setFieldDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            フィールド追加
          </Button>
        </CardHeader>
        <CardContent>
          <FieldList
            fields={fields}
            isLoading={isLoadingFields}
            onEdit={(field) => {
              setEditingField(field);
              setFieldDialogOpen(true);
            }}
            onDelete={(field) => setDeleteFieldTarget(field)}
            onReorder={(fieldIds) => reorderMutation.mutate(fieldIds)}
            onAddNew={() => {
              setEditingField(null);
              setFieldDialogOpen(true);
            }}
          />
        </CardContent>
      </Card>

      <FieldFormDialog
        open={fieldDialogOpen}
        onOpenChange={(open) => {
          setFieldDialogOpen(open);
          if (!open) setEditingField(null);
        }}
        onSubmit={(data) => {
          if (editingField) {
            updateFieldMutation.mutate({ ...data, id: editingField.id });
          } else {
            createFieldMutation.mutate({
              ...data,
              sort_order: fields.length,
            });
          }
        }}
        isSubmitting={
          createFieldMutation.isPending || updateFieldMutation.isPending
        }
        field={editingField}
        mode={editingField ? "edit" : "create"}
        masterDatasets={masterDatasets}
        isLoadingDatasets={isLoadingDatasets}
      />

      <Dialog
        open={!!deleteFieldTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteFieldTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>フィールドを削除</DialogTitle>
            <DialogDescription>
              フィールド「{deleteFieldTarget?.display_name}
              」を削除しますか？この操作は取り消せません。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteFieldTarget(null)}
            >
              キャンセル
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteFieldTarget)
                  deleteFieldMutation.mutate(deleteFieldTarget.id);
              }}
              disabled={deleteFieldMutation.isPending}
            >
              {deleteFieldMutation.isPending ? "削除中..." : "削除"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
