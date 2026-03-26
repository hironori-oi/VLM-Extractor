"use client";

import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MasterDataset, MasterMatchType } from "@/types";

const matchTypeOptions: { value: MasterMatchType; label: string }[] = [
  { value: "exact", label: "完全一致" },
  { value: "prefix", label: "前方一致" },
  { value: "suffix", label: "後方一致" },
  { value: "partial", label: "部分一致" },
  { value: "fuzzy", label: "あいまい一致" },
];

interface MasterMatchingConfigProps {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  datasetId: string | null;
  onDatasetIdChange: (id: string | null) => void;
  matchType: MasterMatchType;
  onMatchTypeChange: (type: MasterMatchType) => void;
  datasets: MasterDataset[];
  isLoadingDatasets?: boolean;
}

export function MasterMatchingConfig({
  enabled,
  onEnabledChange,
  datasetId,
  onDatasetIdChange,
  matchType,
  onMatchTypeChange,
  datasets,
  isLoadingDatasets = false,
}: MasterMatchingConfigProps) {
  return (
    <div className="space-y-4 rounded-lg border p-4">
      <div className="flex items-center justify-between">
        <Label htmlFor="master-matching-switch" className="font-medium">
          マスタ照合
        </Label>
        <Switch
          id="master-matching-switch"
          checked={enabled}
          onCheckedChange={onEnabledChange}
        />
      </div>

      {enabled && (
        <div className="space-y-3 pt-2">
          <div className="grid gap-2">
            <Label htmlFor="master-dataset">マスタデータセット</Label>
            <Select
              value={datasetId ?? ""}
              onValueChange={(v) => onDatasetIdChange(v || null)}
            >
              <SelectTrigger id="master-dataset">
                <SelectValue
                  placeholder={
                    isLoadingDatasets
                      ? "読み込み中..."
                      : "データセットを選択"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {datasets.map((ds) => (
                  <SelectItem key={ds.id} value={ds.id}>
                    {ds.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="match-type">照合方式</Label>
            <Select
              value={matchType}
              onValueChange={(v) => onMatchTypeChange(v as MasterMatchType)}
            >
              <SelectTrigger id="match-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {matchTypeOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    </div>
  );
}
