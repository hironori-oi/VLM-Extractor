// ============================================================
// T-6.4: Provider model definitions (single source of truth)
// ============================================================

import type { AiProvider, AiRole } from "@/types";

export interface ProviderModelEntry {
  id: string;
  name: string;
  role: AiRole;
}

export interface ProviderDefinition {
  name: string;
  models: ProviderModelEntry[];
}

export const PROVIDER_MODELS: Record<AiProvider, ProviderDefinition> = {
  openai: {
    name: "OpenAI",
    models: [
      { id: "gpt-4o-mini", name: "GPT-4o Mini", role: "screening" },
      { id: "gpt-4o", name: "GPT-4o", role: "precision" },
    ],
  },
  anthropic: {
    name: "Anthropic",
    models: [
      {
        id: "claude-sonnet-4-6-20250514",
        name: "Claude Sonnet 4.6",
        role: "precision",
      },
    ],
  },
  google: {
    name: "Google",
    models: [
      { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", role: "screening" },
      { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro", role: "precision" },
    ],
  },
  ollama: {
    name: "Ollama (Local)",
    models: [], // Populated dynamically via /api/ai/ollama/models
  },
};

/**
 * Build a flat list of providers with their models for the API response.
 */
export function getProviderModelList() {
  return Object.entries(PROVIDER_MODELS).map(([id, def]) => ({
    id,
    name: def.name,
    models: def.models,
  }));
}
