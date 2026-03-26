"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface UsageSummary {
  total_calls: number;
  total_input_tokens: number;
  total_output_tokens: number;
  total_cost: number;
}

interface UsageSummaryCardsProps {
  summary: UsageSummary;
  period: string;
}

function formatTokenCount(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1)}M`;
  }
  if (tokens >= 1_000) {
    return `${(tokens / 1_000).toFixed(1)}K`;
  }
  return String(tokens);
}

function formatCost(cost: number): string {
  if (cost === 0) return "$0.00";
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  return `$${cost.toFixed(2)}`;
}

function getPeriodLabel(period: string): string {
  switch (period) {
    case "7d":
      return "過去7日間";
    case "30d":
      return "過去30日間";
    case "all":
      return "全期間";
    default:
      return period;
  }
}

export function UsageSummaryCards({ summary, period }: UsageSummaryCardsProps) {
  const periodLabel = getPeriodLabel(period);

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            トークン数 ({periodLabel})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {formatTokenCount(summary.total_input_tokens + summary.total_output_tokens)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            入力: {formatTokenCount(summary.total_input_tokens)} / 出力: {formatTokenCount(summary.total_output_tokens)}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            推定コスト ({periodLabel})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {formatCost(summary.total_cost)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            USD換算 (税別)
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            API呼出回数 ({periodLabel})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {summary.total_calls.toLocaleString()}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            回
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
