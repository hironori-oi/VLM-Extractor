/**
 * Shared React Query configuration for optimal caching behavior.
 *
 * staleTime: how long data is considered fresh (no refetch).
 * gcTime: how long inactive data stays in cache before garbage collection.
 */
export const queryConfig = {
  /** Frequently changing data (extraction results, batch status) */
  realtime: {
    staleTime: 10 * 1000, // 10 seconds
    gcTime: 2 * 60 * 1000, // 2 minutes
  },

  /** Standard data (schemas, documents, settings) */
  standard: {
    staleTime: 60 * 1000, // 1 minute
    gcTime: 5 * 60 * 1000, // 5 minutes
  },

  /** Rarely changing data (presets, master datasets, stats) */
  stable: {
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
  },

  /** Static reference data (field types, provider lists) */
  static: {
    staleTime: 30 * 60 * 1000, // 30 minutes
    gcTime: 60 * 60 * 1000, // 1 hour
  },
} as const;
