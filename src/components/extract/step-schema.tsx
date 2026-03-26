"use client";

import { FileText, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils/cn";
import type { ExtractionSchema } from "@/types";

interface StepSchemaProps {
  schemas: ExtractionSchema[];
  isLoading: boolean;
  selectedSchemaId: string | null;
  onSelectSchema: (id: string) => void;
  onNext: () => void;
  onBack: () => void;
}

export function StepSchema({
  schemas,
  isLoading,
  selectedSchemaId,
  onSelectSchema,
  onNext,
  onBack,
}: StepSchemaProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))
        ) : schemas.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
            <FileText className="h-12 w-12 text-muted-foreground/50" />
            <h3 className="mt-4 text-lg font-semibold">
              スキーマがありません
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              先にスキーマを作成してください。
            </p>
          </div>
        ) : (
          schemas.map((schema) => (
            <Card
              key={schema.id}
              className={cn(
                "cursor-pointer transition-colors",
                selectedSchemaId === schema.id
                  ? "border-primary bg-primary/5"
                  : "hover:bg-muted/50"
              )}
              onClick={() => onSelectSchema(schema.id)}
            >
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium">{schema.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {schema.description || "説明なし"}
                  </p>
                </div>
                {selectedSchemaId === schema.id && (
                  <Check className="h-4 w-4 text-primary" />
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <div className="flex justify-between">
        <Button variant="outline" onClick={onBack}>
          戻る
        </Button>
        <Button
          onClick={onNext}
          disabled={!selectedSchemaId}
        >
          次へ
        </Button>
      </div>
    </div>
  );
}
