"use client";

import { Database, Pencil, Trash2, Calendar } from "lucide-react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { MasterDataset } from "@/types";

interface DatasetCardProps {
  dataset: MasterDataset;
  recordCount?: number;
  onEdit: (dataset: MasterDataset) => void;
  onDelete: (dataset: MasterDataset) => void;
  onClick: (dataset: MasterDataset) => void;
}

export function DatasetCard({
  dataset,
  recordCount = 0,
  onEdit,
  onDelete,
  onClick,
}: DatasetCardProps) {
  return (
    <Card
      className="cursor-pointer transition-colors hover:bg-muted/50"
      onClick={() => onClick(dataset)}
    >
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-muted-foreground" />
          <CardTitle className="text-base">{dataset.name}</CardTitle>
        </div>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(dataset);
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
              onDelete(dataset);
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground line-clamp-2">
          {dataset.description || "説明なし"}
        </p>
      </CardContent>
      <CardFooter className="justify-between text-xs text-muted-foreground">
        <Badge variant="secondary">{recordCount} 件</Badge>
        <span className="flex items-center gap-1">
          <Calendar className="h-3 w-3" />
          {new Date(dataset.created_at).toLocaleDateString("ja-JP")}
        </span>
      </CardFooter>
    </Card>
  );
}
