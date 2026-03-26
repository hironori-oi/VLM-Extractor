import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ExtractionResult } from "@/types";

const RESULTS_KEY = ["results"];

async function fetchApi<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? `Request failed: ${res.status}`);
  }
  const json = await res.json();
  return json.data as T;
}

/** Fetch a list of results with optional filter (all | confirmed | unconfirmed) */
export function useResults(filter?: "all" | "confirmed" | "unconfirmed") {
  return useQuery({
    queryKey: [...RESULTS_KEY, filter ?? "all"],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filter && filter !== "all") {
        params.set("status", filter);
      }
      return fetchApi<ExtractionResult[]>(`/api/results?${params.toString()}`);
    },
  });
}

/** Fetch a single result by ID (with document, schema, fields) */
export function useResult(id: string | undefined) {
  return useQuery({
    queryKey: [...RESULTS_KEY, id],
    queryFn: () => fetchApi<ExtractionResult>(`/api/results/${id}`),
    enabled: !!id,
  });
}

/** Confirm a single result */
export function useConfirmResult() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      fetchApi<ExtractionResult>(`/api/results/${id}/confirm`, {
        method: "POST",
      }),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: RESULTS_KEY });
      queryClient.invalidateQueries({ queryKey: [...RESULTS_KEY, id] });
    },
  });
}

/** Bulk confirm multiple results */
export function useBulkConfirm() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (resultIds: string[]) =>
      fetchApi<{ confirmed_count: number; result_ids: string[] }>(
        "/api/results/bulk-confirm",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ result_ids: resultIds }),
        }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: RESULTS_KEY });
    },
  });
}

/** Save corrected data for a result */
export function useSaveCorrection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      correctedData,
    }: {
      id: string;
      correctedData: Record<string, unknown>;
    }) =>
      fetchApi<ExtractionResult>(`/api/results/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ corrected_data: correctedData }),
      }),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: RESULTS_KEY });
      queryClient.invalidateQueries({ queryKey: [...RESULTS_KEY, id] });
    },
  });
}
