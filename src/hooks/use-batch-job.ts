"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { BatchJob, BatchJobDocument } from "@/types";

const BATCH_JOBS_KEY = ["batch-jobs"];

interface BatchJobWithDocuments extends BatchJob {
  documents: (BatchJobDocument & {
    documents: {
      id: string;
      file_name: string;
      file_size: number | null;
      page_count: number | null;
    } | null;
  })[];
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

/**
 * Fetch all batch jobs for the current user.
 */
export function useBatchJobs() {
  return useQuery({
    queryKey: BATCH_JOBS_KEY,
    queryFn: () => fetchApi<BatchJob[]>("/api/extract/batch"),
  });
}

/**
 * Fetch a single batch job with document details.
 * Polls every 3 seconds when the job is running.
 */
export function useBatchJob(jobId: string | undefined) {
  return useQuery({
    queryKey: [...BATCH_JOBS_KEY, jobId],
    queryFn: () =>
      fetchApi<BatchJobWithDocuments>(`/api/extract/batch/${jobId}`),
    enabled: !!jobId,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data && (data.status === "running" || data.status === "queued")) {
        return 3000;
      }
      return false;
    },
  });
}

/**
 * Create a new batch job.
 */
export function useCreateBatchJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { document_ids: string[]; schema_id: string }) =>
      fetchApi<BatchJob>("/api/extract/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BATCH_JOBS_KEY });
    },
  });
}

/**
 * Cancel a running batch job.
 */
export function useCancelBatchJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (jobId: string) =>
      fetchApi<{ message: string }>(`/api/extract/batch/${jobId}/cancel`, {
        method: "POST",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BATCH_JOBS_KEY });
    },
  });
}

/**
 * Retry failed documents in a batch job.
 */
export function useRetryBatchJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (jobId: string) =>
      fetchApi<{ message: string; retrying_count: number }>(
        `/api/extract/batch/${jobId}/retry`,
        { method: "POST" }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BATCH_JOBS_KEY });
    },
  });
}

export type { BatchJobWithDocuments };
