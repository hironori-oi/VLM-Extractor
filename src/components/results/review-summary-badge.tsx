"use client";

import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface ReviewSummaryBadgeProps {
  /** Number of fields requiring manual review */
  reviewCount: number;
  /** Total number of fields */
  totalFields: number;
}

export function ReviewSummaryBadge({
  reviewCount,
  totalFields,
}: ReviewSummaryBadgeProps) {
  if (reviewCount === 0) {
    return (
      <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-200">
        確認完了
      </Badge>
    );
  }

  return (
    <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 dark:bg-amber-900 dark:text-amber-200">
      <AlertTriangle className="mr-1 h-3 w-3" />
      {reviewCount}/{totalFields} 要確認
    </Badge>
  );
}
