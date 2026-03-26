"use client";

import { useQuery } from "@tanstack/react-query";
import { StatsCards } from "@/components/dashboard/stats-cards";
import { RecentResults } from "@/components/dashboard/recent-results";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { AccuracyStats } from "@/components/dashboard/accuracy-stats";

interface DashboardStats {
  schemaCount: number;
  documentCount: number;
  resultCount: number;
  confirmedRate: number;
}

interface RecentResult {
  id: string;
  file_name: string;
  schema_name: string;
  created_at: string;
  avg_confidence: number;
  is_confirmed: boolean;
}

export default function DashboardPage() {
  const { data: stats, isLoading: isLoadingStats } =
    useQuery<DashboardStats>({
      queryKey: ["dashboard-stats"],
      queryFn: async () => {
        const defaultStats = {
          schemaCount: 0,
          documentCount: 0,
          resultCount: 0,
          confirmedRate: 0,
        };
        try {
          const [schemasRes, docsRes, resultsRes] = await Promise.all([
            fetch("/api/schemas"),
            fetch("/api/documents"),
            fetch("/api/results?limit=1"),
          ]);
          const schemas = schemasRes.ok ? await schemasRes.json() : { data: [] };
          const docs = docsRes.ok ? await docsRes.json() : { data: [] };
          const results = resultsRes.ok ? await resultsRes.json() : { data: [], pagination: { total: 0 } };
          const total = results.pagination?.total ?? 0;
          const confirmed = Array.isArray(results.data)
            ? results.data.filter((r: Record<string, unknown>) => r.is_confirmed).length
            : 0;
          return {
            schemaCount: Array.isArray(schemas.data) ? schemas.data.length : 0,
            documentCount: Array.isArray(docs.data) ? docs.data.length : 0,
            resultCount: total,
            confirmedRate: total > 0 ? Math.round((confirmed / total) * 100) : 0,
          };
        } catch {
          return defaultStats;
        }
      },
    });

  const { data: recentResults = [], isLoading: isLoadingRecent } = useQuery<
    RecentResult[]
  >({
    queryKey: ["recent-results"],
    queryFn: async () => {
      const res = await fetch("/api/results?limit=5");
      if (!res.ok) return [];
      const json = await res.json();
      return (json.data ?? []).map((r: Record<string, unknown>) => ({
        id: r.id,
        file_name: (r.documents as Record<string, unknown>)?.file_name ?? "不明",
        schema_name: (r.extraction_schemas as Record<string, unknown>)?.name ?? "不明",
        created_at: r.created_at,
        avg_confidence: 0,
        is_confirmed: r.is_confirmed,
      }));
    },
  });

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          ダッシュボード
        </h1>
        <p className="text-muted-foreground">
          PDF データ抽出の概要
        </p>
      </div>

      <StatsCards stats={stats ?? null} isLoading={isLoadingStats} />

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <RecentResults
          results={recentResults}
          isLoading={isLoadingRecent}
        />
        <QuickActions />
      </div>

      <div className="mt-6">
        <AccuracyStats />
      </div>
    </>
  );
}
