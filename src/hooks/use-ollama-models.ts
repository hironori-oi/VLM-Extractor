import { useQuery } from "@tanstack/react-query";

export interface OllamaModelInfo {
  name: string;
  modified_at: string;
  size: number;
}

async function fetchOllamaModels(baseUrl: string): Promise<OllamaModelInfo[]> {
  const params = new URLSearchParams({ base_url: baseUrl });
  const res = await fetch(`/api/ai/ollama/models?${params}`);
  if (!res.ok) return [];
  const json = await res.json();
  return json.data?.models ?? [];
}

export function useOllamaModels(baseUrl: string, enabled = true) {
  return useQuery<OllamaModelInfo[]>({
    queryKey: ["ollama-models", baseUrl],
    queryFn: () => fetchOllamaModels(baseUrl),
    enabled: enabled && baseUrl.length > 0,
    staleTime: 30_000,
    retry: false,
  });
}
