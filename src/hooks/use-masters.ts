import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MasterDataset, MasterRecord, MasterMatchType } from "@/types";

const MASTERS_KEY = ["masters"];

function masterKey(id: string) {
  return [...MASTERS_KEY, id];
}

function recordsKey(id: string) {
  return [...MASTERS_KEY, id, "records"];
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

// --- Dataset hooks ---

export function useMasters() {
  return useQuery({
    queryKey: MASTERS_KEY,
    queryFn: () => fetchApi<MasterDataset[]>("/api/masters"),
  });
}

export function useMaster(id: string | undefined) {
  return useQuery({
    queryKey: masterKey(id ?? ""),
    queryFn: () =>
      fetchApi<MasterDataset & { record_count: number }>(
        `/api/masters/${id}`
      ),
    enabled: !!id,
  });
}

export function useCreateMaster() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; description?: string }) =>
      fetchApi<MasterDataset>("/api/masters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MASTERS_KEY });
    },
  });
}

export function useUpdateMaster() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { name?: string; description?: string };
    }) =>
      fetchApi<MasterDataset>(`/api/masters/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: MASTERS_KEY });
      queryClient.invalidateQueries({ queryKey: masterKey(id) });
    },
  });
}

export function useDeleteMaster() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      fetchApi<{ success: boolean }>(`/api/masters/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MASTERS_KEY });
    },
  });
}

// --- Record hooks ---

export function useMasterRecords(
  id: string | undefined,
  options?: { limit?: number; offset?: number }
) {
  const limit = options?.limit ?? 50;
  const offset = options?.offset ?? 0;

  return useQuery({
    queryKey: [...recordsKey(id ?? ""), { limit, offset }],
    queryFn: async () => {
      const res = await fetch(
        `/api/masters/${id}/records?limit=${limit}&offset=${offset}`
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          body?.error?.message ?? `Request failed: ${res.status}`
        );
      }
      const json = await res.json();
      return json as {
        data: MasterRecord[];
        pagination: { total: number; limit: number; offset: number };
      };
    },
    enabled: !!id,
  });
}

export function useCreateMasterRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      datasetId,
      data,
    }: {
      datasetId: string;
      data: {
        value: string;
        aliases?: string[];
        metadata?: Record<string, unknown>;
        sort_order?: number;
      };
    }) =>
      fetchApi<MasterRecord>(`/api/masters/${datasetId}/records`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: (_, { datasetId }) => {
      queryClient.invalidateQueries({ queryKey: recordsKey(datasetId) });
      queryClient.invalidateQueries({ queryKey: masterKey(datasetId) });
    },
  });
}

export function useUpdateMasterRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      datasetId,
      recordId,
      data,
    }: {
      datasetId: string;
      recordId: string;
      data: Partial<{
        value: string;
        aliases: string[];
        metadata: Record<string, unknown>;
        sort_order: number;
      }>;
    }) =>
      fetchApi<MasterRecord>(
        `/api/masters/${datasetId}/records/${recordId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      ),
    onSuccess: (_, { datasetId }) => {
      queryClient.invalidateQueries({ queryKey: recordsKey(datasetId) });
    },
  });
}

export function useDeleteMasterRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      datasetId,
      recordId,
    }: {
      datasetId: string;
      recordId: string;
    }) =>
      fetchApi<{ success: boolean }>(
        `/api/masters/${datasetId}/records/${recordId}`,
        {
          method: "DELETE",
        }
      ),
    onSuccess: (_, { datasetId }) => {
      queryClient.invalidateQueries({ queryKey: recordsKey(datasetId) });
      queryClient.invalidateQueries({ queryKey: masterKey(datasetId) });
    },
  });
}

// --- Import/Export ---

export function useImportMasterCsv() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      datasetId,
      file,
    }: {
      datasetId: string;
      file: File;
    }) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/masters/${datasetId}/import`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          body?.error?.message ?? `Request failed: ${res.status}`
        );
      }
      const json = await res.json();
      return json.data as {
        imported: number;
        total_rows: number;
        skipped: number;
      };
    },
    onSuccess: (_, { datasetId }) => {
      queryClient.invalidateQueries({ queryKey: recordsKey(datasetId) });
      queryClient.invalidateQueries({ queryKey: masterKey(datasetId) });
    },
  });
}

// --- Match ---

export function useMatchMaster() {
  return useMutation({
    mutationFn: (data: {
      value: string;
      dataset_id: string;
      match_type: MasterMatchType;
      limit?: number;
    }) =>
      fetchApi<{
        exact_match: MasterRecord | null;
        candidates: MasterRecord[];
      }>("/api/masters/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
  });
}
