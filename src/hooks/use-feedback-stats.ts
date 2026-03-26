import { useQuery } from "@tanstack/react-query";

export interface FeedbackStats {
  period: string;
  total_corrections: number;
  by_type: Record<string, number>;
  top_fields: Array<{
    field_key: string;
    total: number;
    by_type: Record<string, number>;
  }>;
}

async function fetchApi<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? `Request failed: ${res.status}`);
  }
  const json = await res.json();
  return json.data as T;
}

export function useFeedbackStats(params?: {
  period?: string;
  schemaId?: string;
}) {
  const searchParams = new URLSearchParams();
  if (params?.period) searchParams.set("period", params.period);
  if (params?.schemaId) searchParams.set("schema_id", params.schemaId);

  return useQuery({
    queryKey: ["feedback-stats", params?.period, params?.schemaId],
    queryFn: () =>
      fetchApi<FeedbackStats>(
        `/api/feedback/stats?${searchParams.toString()}`
      ),
  });
}
