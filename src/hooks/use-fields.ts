import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ExtractionField } from "@/types";

function fieldsKey(schemaId: string) {
  return ["schemas", schemaId, "fields"];
}

async function fetchApi<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? `Request failed: ${res.status}`);
  }
  const json = await res.json();
  return json.data as T;
}

export function useFields(schemaId: string | undefined) {
  return useQuery({
    queryKey: fieldsKey(schemaId ?? ""),
    queryFn: () =>
      fetchApi<ExtractionField[]>(`/api/schemas/${schemaId}/fields`),
    enabled: !!schemaId,
  });
}

export function useCreateField() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      schemaId,
      data,
    }: {
      schemaId: string;
      data: Omit<ExtractionField, "id" | "schema_id" | "created_at">;
    }) =>
      fetchApi<ExtractionField>(`/api/schemas/${schemaId}/fields`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: (_, { schemaId }) => {
      queryClient.invalidateQueries({ queryKey: fieldsKey(schemaId) });
      queryClient.invalidateQueries({ queryKey: ["schemas", schemaId] });
    },
  });
}

export function useUpdateField() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      schemaId,
      fieldId,
      data,
    }: {
      schemaId: string;
      fieldId: string;
      data: Partial<ExtractionField>;
    }) =>
      fetchApi<ExtractionField>(
        `/api/schemas/${schemaId}/fields/${fieldId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      ),
    onSuccess: (_, { schemaId }) => {
      queryClient.invalidateQueries({ queryKey: fieldsKey(schemaId) });
      queryClient.invalidateQueries({ queryKey: ["schemas", schemaId] });
    },
  });
}

export function useDeleteField() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      schemaId,
      fieldId,
    }: {
      schemaId: string;
      fieldId: string;
    }) =>
      fetchApi<{ success: boolean }>(
        `/api/schemas/${schemaId}/fields/${fieldId}`,
        {
          method: "DELETE",
        }
      ),
    onSuccess: (_, { schemaId }) => {
      queryClient.invalidateQueries({ queryKey: fieldsKey(schemaId) });
      queryClient.invalidateQueries({ queryKey: ["schemas", schemaId] });
    },
  });
}

export function useReorderFields() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      schemaId,
      fieldIds,
    }: {
      schemaId: string;
      fieldIds: string[];
    }) =>
      fetchApi<{ success: boolean }>(
        `/api/schemas/${schemaId}/fields/reorder`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ field_ids: fieldIds }),
        }
      ),
    onSuccess: (_, { schemaId }) => {
      queryClient.invalidateQueries({ queryKey: fieldsKey(schemaId) });
    },
  });
}
