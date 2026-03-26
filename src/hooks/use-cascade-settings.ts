"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { ConfidenceThreshold, CascadeConfig } from "@/types/cascade";
import {
  DEFAULT_CONFIDENCE_THRESHOLDS,
  DEFAULT_CASCADE_CONFIG,
} from "@/types/cascade";

/**
 * React Query hook for confidence threshold settings.
 */
export function useConfidenceThresholds() {
  return useQuery<ConfidenceThreshold>({
    queryKey: ["settings", "confidence"],
    queryFn: async () => {
      const res = await fetch("/api/settings/confidence");
      if (!res.ok) throw new Error("Failed to fetch confidence settings");
      const json = await res.json();
      return json.data ?? DEFAULT_CONFIDENCE_THRESHOLDS;
    },
  });
}

/**
 * Mutation hook for updating confidence thresholds.
 */
export function useUpdateConfidenceThresholds() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (thresholds: ConfidenceThreshold) => {
      const res = await fetch("/api/settings/confidence", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(thresholds),
      });
      if (!res.ok) throw new Error("Failed to save confidence settings");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "confidence"] });
    },
  });
}

/**
 * React Query hook for cascade config.
 * Cascade config is stored as part of the settings (ai model configs).
 */
export function useCascadeConfig() {
  return useQuery<CascadeConfig>({
    queryKey: ["settings", "cascade"],
    queryFn: async () => {
      const res = await fetch("/api/settings");
      if (!res.ok) throw new Error("Failed to fetch settings");
      const json = await res.json();
      const data = json.data;

      // Build cascade config from model configs
      const models = data?.models ?? [];
      const screeningModel = models.find(
        (m: { role: string; is_active: boolean }) =>
          m.role === "screening" && m.is_active
      );
      const precisionModel = models.find(
        (m: { role: string }) => m.role === "precision"
      );

      return {
        enabled: !!precisionModel?.is_active,
        confidence_threshold: DEFAULT_CASCADE_CONFIG.confidence_threshold,
        stage1: screeningModel
          ? { provider: screeningModel.provider, model_id: screeningModel.model_id }
          : DEFAULT_CASCADE_CONFIG.stage1,
        stage2: precisionModel
          ? { provider: precisionModel.provider, model_id: precisionModel.model_id }
          : DEFAULT_CASCADE_CONFIG.stage2,
      } satisfies CascadeConfig;
    },
  });
}

/**
 * Mutation hook for saving cascade configuration.
 */
export function useUpdateCascadeConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (config: CascadeConfig) => {
      // Save Stage 2 model config
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: config.stage2.provider,
          model_id: config.stage2.model_id,
          role: "precision",
          is_active: config.enabled,
        }),
      });
      if (!res.ok) throw new Error("Failed to save cascade config");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      queryClient.invalidateQueries({ queryKey: ["settings", "cascade"] });
    },
  });
}
