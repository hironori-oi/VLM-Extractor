"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SchemaList } from "@/components/schemas/schema-list";
import { CreateSchemaDialog } from "@/components/schemas/create-schema-dialog";
import { DeleteSchemaDialog } from "@/components/schemas/delete-schema-dialog";
import { useToast } from "@/hooks/use-toast";
import type { ExtractionSchema } from "@/types";

interface SchemaWithFieldCount extends ExtractionSchema {
  field_count?: number;
}

export default function SchemasPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [editSchema, setEditSchema] = useState<ExtractionSchema | null>(null);
  const [deleteSchema, setDeleteSchema] = useState<ExtractionSchema | null>(
    null
  );

  const { data: schemas = [], isLoading } = useQuery<SchemaWithFieldCount[]>({
    queryKey: ["schemas"],
    queryFn: async () => {
      const res = await fetch("/api/schemas");
      if (!res.ok) throw new Error("Failed to fetch schemas");
      const json = await res.json();
      return json.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; description: string }) => {
      const res = await fetch("/api/schemas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create schema");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["schemas"] });
      setCreateOpen(false);
      toast({ title: "スキーマを作成しました" });
    },
    onError: () => {
      toast({ title: "スキーマの作成に失敗しました", variant: "destructive" });
    },
  });

  const createFromPresetMutation = useMutation({
    mutationFn: async (data: {
      preset_id: string;
      name?: string;
      description?: string;
    }) => {
      const res = await fetch("/api/schemas/presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create schema from preset");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["schemas"] });
      setCreateOpen(false);
      toast({ title: "プリセットからスキーマを作成しました" });
    },
    onError: () => {
      toast({
        title: "プリセットからのスキーマ作成に失敗しました",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: {
      id: string;
      name: string;
      description: string;
    }) => {
      const res = await fetch(`/api/schemas/${data.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: data.name, description: data.description }),
      });
      if (!res.ok) throw new Error("Failed to update schema");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["schemas"] });
      setEditSchema(null);
      toast({ title: "スキーマを更新しました" });
    },
    onError: () => {
      toast({ title: "スキーマの更新に失敗しました", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/schemas/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete schema");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["schemas"] });
      setDeleteSchema(null);
      toast({ title: "スキーマを削除しました" });
    },
    onError: () => {
      toast({ title: "スキーマの削除に失敗しました", variant: "destructive" });
    },
  });

  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            スキーマ管理
          </h1>
          <p className="text-muted-foreground">
            PDFデータ抽出用のスキーマを管理します。
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          新規作成
        </Button>
      </div>

      <SchemaList
        schemas={schemas}
        isLoading={isLoading}
        onEdit={(schema) => setEditSchema(schema)}
        onDelete={(schema) => setDeleteSchema(schema)}
        onClick={(schema) => router.push(`/schemas/${schema.id}`)}
        onCreateNew={() => setCreateOpen(true)}
      />

      <CreateSchemaDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSubmit={(data) => createMutation.mutate(data)}
        onSubmitPreset={(data) => createFromPresetMutation.mutate(data)}
        isSubmitting={createMutation.isPending || createFromPresetMutation.isPending}
        mode="create"
      />

      {editSchema && (
        <CreateSchemaDialog
          open={!!editSchema}
          onOpenChange={(open) => {
            if (!open) setEditSchema(null);
          }}
          onSubmit={(data) =>
            updateMutation.mutate({ id: editSchema.id, ...data })
          }
          isSubmitting={updateMutation.isPending}
          defaultValues={{
            name: editSchema.name,
            description: editSchema.description ?? "",
          }}
          mode="edit"
        />
      )}

      <DeleteSchemaDialog
        open={!!deleteSchema}
        onOpenChange={(open) => {
          if (!open) setDeleteSchema(null);
        }}
        schema={deleteSchema}
        onConfirm={() => {
          if (deleteSchema) deleteMutation.mutate(deleteSchema.id);
        }}
        isDeleting={deleteMutation.isPending}
      />
    </>
  );
}
