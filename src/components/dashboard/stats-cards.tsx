"use client";

import { FileText, FolderOpen, ClipboardCheck, CheckCircle } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface StatsData {
  schemaCount: number;
  documentCount: number;
  resultCount: number;
  confirmedRate: number;
}

interface StatsCardsProps {
  stats: StatsData | null;
  isLoading: boolean;
}

export function StatsCards({ stats, isLoading }: StatsCardsProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[108px] rounded-xl" />
        ))}
      </div>
    );
  }

  const cards = [
    {
      title: "スキーマ数",
      value: stats?.schemaCount ?? 0,
      description: "定義済みスキーマ",
      icon: FileText,
    },
    {
      title: "ドキュメント数",
      value: stats?.documentCount ?? 0,
      description: "アップロード済みPDF",
      icon: FolderOpen,
    },
    {
      title: "抽出結果数",
      value: stats?.resultCount ?? 0,
      description: "抽出済み結果",
      icon: ClipboardCheck,
    },
    {
      title: "確認済み率",
      value: `${stats?.confirmedRate ?? 0}%`,
      description: "確認完了の割合",
      icon: CheckCircle,
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
            <card.icon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{card.value}</div>
            <p className="text-xs text-muted-foreground">{card.description}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
