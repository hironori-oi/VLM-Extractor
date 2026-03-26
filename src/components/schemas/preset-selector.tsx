"use client";

import {
  FileText,
  Truck,
  Calculator,
  ShoppingCart,
  Receipt,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { PresetTemplate } from "@/lib/presets/templates";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  FileText,
  Truck,
  Calculator,
  ShoppingCart,
  Receipt,
};

interface PresetSelectorProps {
  presets: PresetTemplate[];
  selectedId: string | null;
  onSelect: (presetId: string) => void;
  isLoading?: boolean;
}

export function PresetSelector({
  presets,
  selectedId,
  onSelect,
  isLoading = false,
}: PresetSelectorProps) {
  if (isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-[140px] animate-pulse rounded-xl bg-muted"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {presets.map((preset) => {
        const IconComponent = ICON_MAP[preset.icon] ?? FileText;
        const isSelected = selectedId === preset.id;
        const headerCount = preset.fields.filter(
          (f) => f.group_type === "header"
        ).length;
        const tableCount = preset.fields.filter(
          (f) => f.group_type === "table"
        ).length;

        return (
          <Card
            key={preset.id}
            className={`cursor-pointer transition-colors hover:border-primary/50 ${
              isSelected
                ? "border-primary bg-primary/5 ring-1 ring-primary"
                : ""
            }`}
            onClick={() => onSelect(preset.id)}
          >
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <IconComponent className="h-5 w-5 text-muted-foreground" />
                <CardTitle className="text-sm font-medium">
                  {preset.name}
                </CardTitle>
              </div>
              <CardDescription className="text-xs line-clamp-2">
                {preset.description}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1">
                <Badge variant="outline" className="text-xs">
                  {headerCount} header
                </Badge>
                {tableCount > 0 && (
                  <Badge variant="outline" className="text-xs">
                    {tableCount} table
                  </Badge>
                )}
                <Badge variant="secondary" className="text-xs">
                  {preset.fields.length} fields
                </Badge>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
