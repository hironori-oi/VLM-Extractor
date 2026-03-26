"use client";

import { FileText, Pencil, Trash2, Calendar } from "lucide-react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { ExtractionSchema } from "@/types";

interface SchemaCardProps {
  schema: ExtractionSchema;
  fieldCount?: number;
  onEdit: (schema: ExtractionSchema) => void;
  onDelete: (schema: ExtractionSchema) => void;
  onClick: (schema: ExtractionSchema) => void;
}

export function SchemaCard({
  schema,
  fieldCount = 0,
  onEdit,
  onDelete,
  onClick,
}: SchemaCardProps) {
  return (
    <Card
      className="cursor-pointer transition-colors hover:bg-muted/50"
      onClick={() => onClick(schema)}
    >
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-muted-foreground" />
          <CardTitle className="text-base">{schema.name}</CardTitle>
        </div>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(schema);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-destructive hover:text-destructive"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(schema);
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground line-clamp-2">
          {schema.description || "説明なし"}
        </p>
      </CardContent>
      <CardFooter className="justify-between text-xs text-muted-foreground">
        <Badge variant="secondary">{fieldCount} フィールド</Badge>
        <span className="flex items-center gap-1">
          <Calendar className="h-3 w-3" />
          {new Date(schema.created_at).toLocaleDateString("ja-JP")}
        </span>
      </CardFooter>
    </Card>
  );
}
