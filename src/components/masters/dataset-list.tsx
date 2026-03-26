"use client";

import { Database } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { DatasetCard } from "./dataset-card";
import type { MasterDataset } from "@/types";

interface DatasetWithCount extends MasterDataset {
  record_count?: number;
}

interface DatasetListProps {
  datasets: DatasetWithCount[];
  isLoading: boolean;
  onEdit: (dataset: MasterDataset) => void;
  onDelete: (dataset: MasterDataset) => void;
  onClick: (dataset: MasterDataset) => void;
  onCreateNew: () => void;
}

export function DatasetList({
  datasets,
  isLoading,
  onEdit,
  onDelete,
  onClick,
  onCreateNew,
}: DatasetListProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-[180px] rounded-xl" />
        ))}
      </div>
    );
  }

  if (datasets.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <Database className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-semibold">
          マスタデータがありません
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">
          マスタデータセットを作成して、照合用のデータを登録しましょう。
        </p>
        <button
          onClick={onCreateNew}
          className="mt-4 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90"
        >
          データセットを作成
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {datasets.map((dataset) => (
        <DatasetCard
          key={dataset.id}
          dataset={dataset}
          recordCount={dataset.record_count ?? 0}
          onEdit={onEdit}
          onDelete={onDelete}
          onClick={onClick}
        />
      ))}
    </div>
  );
}
