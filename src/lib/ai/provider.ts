import { createOpenAI } from '@ai-sdk/openai';
import type { AiProvider } from '@/types';

/**
 * Create an AI model instance using direct provider SDKs.
 *
 * This project uses user-provided API keys (not Vercel AI Gateway),
 * so we create provider instances directly with the user's key.
 */
export async function getAiModel(
  provider: AiProvider,
  modelId: string,
  apiKey?: string,
  baseUrl?: string
) {
  switch (provider) {
    case 'openai': {
      const openai = createOpenAI({
        apiKey: apiKey || process.env.OPENAI_API_KEY || '',
        ...(baseUrl ? { baseURL: baseUrl } : {}),
      });
      return openai(modelId);
    }

    case 'ollama': {
      // Ollama uses OpenAI-compatible API
      const ollama = createOpenAI({
        apiKey: 'ollama', // Ollama doesn't need a real key
        baseURL: baseUrl || process.env.OLLAMA_BASE_URL || 'http://localhost:11434/v1',
      });
      return ollama(modelId);
    }

    case 'anthropic': {
      const { createAnthropic } = await import('@ai-sdk/anthropic');
      const anthropic = createAnthropic({
        apiKey: apiKey || process.env.ANTHROPIC_API_KEY || '',
      });
      return anthropic(modelId);
    }

    case 'google': {
      const { createGoogleGenerativeAI } = await import('@ai-sdk/google');
      const google = createGoogleGenerativeAI({
        apiKey: apiKey || process.env.GOOGLE_AI_API_KEY || '',
      });
      return google(modelId);
    }

    default: {
      const fallback = createOpenAI({
        apiKey: apiKey || '',
        ...(baseUrl ? { baseURL: baseUrl } : {}),
      });
      return fallback(modelId);
    }
  }
}

/**
 * Get the display name for a provider.
 */
export function getProviderDisplayName(provider: AiProvider): string {
  const names: Record<AiProvider, string> = {
    openai: 'OpenAI',
    anthropic: 'Anthropic',
    google: 'Google',
    ollama: 'Ollama',
  };
  return names[provider] ?? provider;
}
