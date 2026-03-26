"use client";

import { useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Layers } from "lucide-react";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableFieldRow } from "./field-row";
import type { ExtractionField } from "@/types";

interface FieldListProps {
  fields: ExtractionField[];
  isLoading: boolean;
  onEdit: (field: ExtractionField) => void;
  onDelete: (field: ExtractionField) => void;
  onReorder: (fieldIds: string[]) => void;
  onAddNew: () => void;
}

export function FieldList({
  fields,
  isLoading,
  onEdit,
  onDelete,
  onReorder,
  onAddNew,
}: FieldListProps) {
  const sorted = [...fields].sort((a, b) => a.sort_order - b.sort_order);
  const [items, setItems] = useState<ExtractionField[]>(sorted);

  // Sync with props when fields change
  if (
    fields.length !== items.length ||
    fields.some((f, i) => sorted[i]?.id !== items[i]?.id)
  ) {
    setItems(sorted);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = items.findIndex((f) => f.id === active.id);
    const newIndex = items.findIndex((f) => f.id === over.id);
    const newItems = arrayMove(items, oldIndex, newIndex);
    setItems(newItems);
    onReorder(newItems.map((f) => f.id));
  }

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (fields.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <Layers className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">
          フィールドがありません
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">
          フィールドを追加して、抽出するデータ項目を定義しましょう。
        </p>
        <button
          onClick={onAddNew}
          className="mt-4 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90"
        >
          フィールドを追加
        </button>
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={items.map((f) => f.id)}
        strategy={verticalListSortingStrategy}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[40px]"></TableHead>
              <TableHead>表示名</TableHead>
              <TableHead>キー</TableHead>
              <TableHead>データ型</TableHead>
              <TableHead>グループ</TableHead>
              <TableHead>必須</TableHead>
              <TableHead>マスタ照合</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((field) => (
              <SortableFieldRow
                key={field.id}
                field={field}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </TableBody>
        </Table>
      </SortableContext>
    </DndContext>
  );
}
