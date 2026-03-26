import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ExtractionSchema } from "@/types";

const SCHEMAS_KEY = ["schemas"];

async function fetchApi<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? `Request failed: ${res.status}`);
  }
  const json = await res.json();
  return json.data as T;
}

export function useSchemas() {
  return useQuery({
    queryKey: SCHEMAS_KEY,
    queryFn: () => fetchApi<ExtractionSchema[]>("/api/schemas"),
  });
}

export function useSchema(id: string | undefined) {
  return useQuery({
    queryKey: [...SCHEMAS_KEY, id],
    queryFn: () =>
      fetchApi<ExtractionSchema & { extraction_fields: unknown[] }>(
        `/api/schemas/${id}`
      ),
    enabled: !!id,
  });
}

export function useCreateSchema() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; description?: string }) =>
      fetchApi<ExtractionSchema>("/api/schemas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SCHEMAS_KEY });
    },
  });
}

export function useUpdateSchema() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { name?: string; description?: string };
    }) =>
      fetchApi<ExtractionSchema>(`/api/schemas/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: SCHEMAS_KEY });
      queryClient.invalidateQueries({ queryKey: [...SCHEMAS_KEY, id] });
    },
  });
}

export function useDeleteSchema() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      fetchApi<{ success: boolean }>(`/api/schemas/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SCHEMAS_KEY });
    },
  });
}
