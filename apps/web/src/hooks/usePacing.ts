import { useQuery } from '@tanstack/react-query'

import { api } from '@/lib/api'
import { qk } from '@/lib/queryKeys'
import { useWorkspace } from './useWorkspace'

/**
 * Send pacing for the current workspace. Refetches every 60s and on window
 * focus so "sent today" stays fresh while the app is open.
 */
export function usePacing() {
  const { workspaceId } = useWorkspace()
  return useQuery({
    queryKey: qk.pacing(workspaceId),
    enabled: !!workspaceId,
    staleTime: 15_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    queryFn: ({ signal }) => api.getPacing(signal),
  })
}
