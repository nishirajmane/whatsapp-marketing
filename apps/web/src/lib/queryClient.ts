import { QueryClient } from '@tanstack/react-query'

import { ApiError } from './api'

/**
 * Shared React Query client.
 * Key conventions (see docs/FRONTEND.md): `[resource, workspaceId, params?]`
 * e.g. ['contacts', wsId, { page, search }], ['campaign', wsId, id].
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        // Don't retry client errors (4xx) — they won't fix themselves.
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false
        const status = (error as { status?: number } | null)?.status
        if (typeof status === 'number' && status >= 400 && status < 500) return false
        return failureCount < 2
      },
    },
    mutations: {
      retry: false,
    },
  },
})
