"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface ModelUsage {
  provider: string;
  model_id: string;
  call_count: number;
  input_tokens: number;
  output_tokens: number;
  estimated_cost: number;
}

interface UsageByModelProps {
  models: ModelUsage[];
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

function getProviderLabel(provider: string): string {
  const labels: Record<string, string> = {
    openai: "OpenAI",
    anthropic: "Anthropic",
    google: "Google",
    ollama: "Ollama",
  };
  return labels[provider] ?? provider;
}

export function UsageByModel({ models }: UsageByModelProps) {
  if (models.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">モデル別内訳</CardTitle>
          <CardDescription>API使用状況のモデル別内訳</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            使用データがありません。
          </p>
        </CardContent>
      </Card>
    );
  }

  // Sort by cost descending
  const sorted = [...models].sort(
    (a, b) => b.estimated_cost - a.estimated_cost
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">モデル別内訳</CardTitle>
        <CardDescription>API使用状況のモデル別内訳</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>プロバイダー</TableHead>
              <TableHead>モデル</TableHead>
              <TableHead className="text-right">呼出回数</TableHead>
              <TableHead className="text-right">入力トークン</TableHead>
              <TableHead className="text-right">出力トークン</TableHead>
              <TableHead className="text-right">推定コスト</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((model) => (
              <TableRow key={`${model.provider}-${model.model_id}`}>
                <TableCell className="font-medium">
                  {getProviderLabel(model.provider)}
                </TableCell>
                <TableCell>{model.model_id}</TableCell>
                <TableCell className="text-right">
                  {model.call_count.toLocaleString()}
                </TableCell>
                <TableCell className="text-right">
                  {formatTokenCount(model.input_tokens)}
                </TableCell>
                <TableCell className="text-right">
                  {formatTokenCount(model.output_tokens)}
                </TableCell>
                <TableCell className="text-right">
                  {formatCost(model.estimated_cost)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
