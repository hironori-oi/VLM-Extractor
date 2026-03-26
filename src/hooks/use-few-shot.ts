import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FewShotExample } from "@/types";

const FEW_SHOT_KEY = ["few-shot"];

async function fetchApi<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? `Request failed: ${res.status}`);
  }
  const json = await res.json();
  return json.data as T;
}

interface FewShotWithRelations extends FewShotExample {
  documents?: { id: string; file_name: string } | null;
  extraction_schemas?: { id: string; name: string } | null;
}

/** Fetch few-shot examples with optional filters */
export function useFewShotExamples(params?: {
  schemaId?: string;
  documentType?: string;
  activeOnly?: boolean;
}) {
  const searchParams = new URLSearchParams();
  if (params?.schemaId) searchParams.set("schema_id", params.schemaId);
  if (params?.documentType) searchParams.set("document_type", params.documentType);
  if (params?.activeOnly === false) searchParams.set("active_only", "false");

  return useQuery({
    queryKey: [...FEW_SHOT_KEY, params?.schemaId, params?.documentType, params?.activeOnly],
    queryFn: () =>
      fetchApi<FewShotWithRelations[]>(`/api/few-shot?${searchParams.toString()}`),
  });
}

/** Toggle active state of a few-shot example */
export function useToggleFewShotActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      fetchApi<FewShotExample>("/api/few-shot", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, is_active: isActive }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FEW_SHOT_KEY });
    },
  });
}

/** Delete a few-shot example */
export function useDeleteFewShot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      fetchApi<{ deleted: boolean }>(`/api/few-shot?id=${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FEW_SHOT_KEY });
    },
  });
}

/** Create a few-shot example manually */
export function useCreateFewShot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      schema_id: string;
      document_id: string;
      document_type: string;
      extraction_data: Record<string, unknown>;
    }) =>
      fetchApi<FewShotExample>("/api/few-shot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FEW_SHOT_KEY });
    },
  });
}
