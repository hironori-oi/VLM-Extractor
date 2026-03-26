"use client";

import { Filter } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ReviewFilterProps {
  /** Whether the filter is active (showing only review-needed items) */
  active: boolean;
  /** Toggle the filter */
  onToggle: () => void;
  /** Number of items needing review */
  reviewCount: number;
}

export function ReviewFilter({
  active,
  onToggle,
  reviewCount,
}: ReviewFilterProps) {
  return (
    <Button
      variant={active ? "default" : "outline"}
      size="sm"
      onClick={onToggle}
      disabled={reviewCount === 0}
    >
      <Filter className="mr-1 h-4 w-4" />
      要確認のみ表示
      {reviewCount > 0 && (
        <span className="ml-1 rounded-full bg-amber-200 px-1.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-800 dark:text-amber-200">
          {reviewCount}
        </span>
      )}
    </Button>
  );
}
