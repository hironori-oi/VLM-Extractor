"use client";

import { Check, AlertTriangle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils/cn";

interface MasterMatchIndicatorProps {
  matched: boolean;
  matchedValue?: string;
}

export function MasterMatchIndicator({
  matched,
  matchedValue,
}: MasterMatchIndicatorProps) {
  if (matched) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex items-center gap-1 text-green-600">
            <Check className="h-3.5 w-3.5" />
          </span>
        </TooltipTrigger>
        <TooltipContent>
          <p>マスタ一致: {matchedValue}</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex items-center gap-1 text-destructive">
          <AlertTriangle className="h-3.5 w-3.5" />
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <p>マスタ不一致</p>
      </TooltipContent>
    </Tooltip>
  );
}
