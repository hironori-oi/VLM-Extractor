"use client";

import { FileText } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { SchemaCard } from "./schema-card";
import type { ExtractionSchema } from "@/types";

interface SchemaWithFieldCount extends ExtractionSchema {
  field_count?: number;
}

interface SchemaListProps {
  schemas: SchemaWithFieldCount[];
  isLoading: boolean;
  onEdit: (schema: ExtractionSchema) => void;
  onDelete: (schema: ExtractionSchema) => void;
  onClick: (schema: ExtractionSchema) => void;
  onCreateNew: () => void;
}

export function SchemaList({
  schemas,
  isLoading,
  onEdit,
  onDelete,
  onClick,
  onCreateNew,
}: SchemaListProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-[180px] rounded-xl" />
        ))}
      </div>
    );
  }

  if (schemas.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <FileText className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">
          スキーマがありません
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">
          抽出スキーマを作成して、PDFからデータを抽出しましょう。
        </p>
        <button
          onClick={onCreateNew}
          className="mt-4 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90"
        >
          スキーマを作成
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {schemas.map((schema) => (
        <SchemaCard
          key={schema.id}
          schema={schema}
          fieldCount={schema.field_count ?? 0}
          onEdit={onEdit}
          onDelete={onDelete}
          onClick={onClick}
        />
      ))}
    </div>
  );
}
