"use client";

import { AlertTriangle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface ManualReviewFlagProps {
  /** The field's confidence score */
  confidence: number;
  /** The threshold below which review is needed */
  threshold: number;
  /** Optional field name for the tooltip */
  fieldName?: string;
}

export function ManualReviewFlag({
  confidence,
  threshold,
  fieldName,
}: ManualReviewFlagProps) {
  if (confidence >= threshold) return null;

  const percent = Math.round(confidence * 100);
  const thresholdPercent = Math.round(threshold * 100);

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex items-center text-amber-600 dark:text-amber-400">
            <AlertTriangle className="h-4 w-4" />
          </span>
        </TooltipTrigger>
        <TooltipContent>
          <p>
            {fieldName ? `${fieldName}: ` : ""}
            要確認 - 信頼度 {percent}% (閾値: {thresholdPercent}%)
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
