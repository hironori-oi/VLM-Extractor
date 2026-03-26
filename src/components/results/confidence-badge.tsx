"use client";

import { Badge } from "@/components/ui/badge";
import type { ExtractionStage } from "@/types";

interface ConfidenceBadgeProps {
  score: number;
  /** Which extraction stage produced this value */
  stage?: ExtractionStage;
  /** Whether this is a composite score (VLM + validation + master) */
  isComposite?: boolean;
}

const stageLabelMap: Record<ExtractionStage, string> = {
  stage1: "S1",
  stage2: "S2",
  text_extraction: "TXT",
};

export function ConfidenceBadge({ score, stage, isComposite }: ConfidenceBadgeProps) {
  const percent = Math.round(score * 100);
  const stageLabel = stage ? stageLabelMap[stage] : null;

  const label = (
    <>
      {stageLabel && (
        <span className="mr-1 text-[10px] opacity-70">[{stageLabel}]</span>
      )}
      {percent}%
      {isComposite && (
        <span className="ml-0.5 text-[10px] opacity-70">*</span>
      )}
    </>
  );

  if (score >= 0.9) {
    return (
      <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-200">
        {label}
      </Badge>
    );
  }
  if (score >= 0.7) {
    return (
      <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100 dark:bg-yellow-900 dark:text-yellow-200">
        {label}
      </Badge>
    );
  }
  return (
    <Badge className="bg-red-100 text-red-800 hover:bg-red-100 dark:bg-red-900 dark:text-red-200">
      {label}
    </Badge>
  );
}
