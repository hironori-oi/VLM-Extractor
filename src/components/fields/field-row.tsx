"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Type,
  Hash,
  CalendarDays,
  DollarSign,
  Phone,
  MapPin,
  Mail,
  List,
  GripVertical,
  Pencil,
  Trash2,
  Link as LinkIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import type { DataType, ExtractionField } from "@/types";

const dataTypeConfig: Record<
  DataType,
  { icon: React.ComponentType<{ className?: string }>; label: string }
> = {
  text: { icon: Type, label: "テキスト" },
  number: { icon: Hash, label: "数値" },
  date: { icon: CalendarDays, label: "日付" },
  amount: { icon: DollarSign, label: "金額" },
  phone: { icon: Phone, label: "電話番号" },
  postal_code: { icon: MapPin, label: "郵便番号" },
  email: { icon: Mail, label: "メール" },
  choice: { icon: List, label: "選択肢" },
};

interface SortableFieldRowProps {
  field: ExtractionField;
  onEdit: (field: ExtractionField) => void;
  onDelete: (field: ExtractionField) => void;
}

export function SortableFieldRow({
  field,
  onEdit,
  onDelete,
}: SortableFieldRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: field.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const typeConfig = dataTypeConfig[field.data_type] ?? {
    icon: Type,
    label: field.data_type ?? "不明",
  };
  const TypeIcon = typeConfig.icon;

  return (
    <TableRow ref={setNodeRef} style={style}>
      <TableCell className="w-[40px]">
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab touch-none rounded p-1 text-muted-foreground hover:bg-muted active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" />
        </button>
      </TableCell>
      <TableCell className="font-medium">{field.display_name}</TableCell>
      <TableCell>
        <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">
          {field.field_key}
        </code>
      </TableCell>
      <TableCell>
        <span className="inline-flex items-center gap-1.5 text-sm">
          <TypeIcon className="h-3.5 w-3.5 text-muted-foreground" />
          {typeConfig.label}
        </span>
      </TableCell>
      <TableCell>
        <Badge variant={field.group_type === "header" ? "default" : "secondary"}>
          {field.group_type === "header" ? "ヘッダー" : "テーブル"}
        </Badge>
      </TableCell>
      <TableCell>
        {field.is_required && (
          <Badge variant="destructive" className="text-xs">
            必須
          </Badge>
        )}
      </TableCell>
      <TableCell>
        {field.master_matching_enabled && (
          <Badge variant="outline" className="gap-1 text-xs">
            <LinkIcon className="h-3 w-3" />
            照合ON
          </Badge>
        )}
      </TableCell>
      <TableCell className="text-right">
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => onEdit(field)}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-destructive hover:text-destructive"
            onClick={() => onDelete(field)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
