import { useQuery, useQueryClient } from '@tanstack/react-query'

import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import { useRealtime } from './useRealtime'
import { useWorkspace } from './useWorkspace'

/**
 * Number of conversations with unread messages (live via Realtime).
 * Mounted once by the app shell; pages can read the cached value with
 * `useQuery({ queryKey: qk.inboxUnread(wsId) })` or just call this hook.
 */
export function useInboxUnread(): number {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  const { data } = useQuery({
    queryKey: qk.inboxUnread(workspaceId),
    enabled: !!workspaceId,
    staleTime: 30_000,
    refetchInterval: 120_000,
    queryFn: async () => {
      const { count, error } = await supabase
        .from('conversations')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', workspaceId!)
        .gt('unread_count', 0)
      if (error) throw error
      return count ?? 0
    },
  })

  useRealtime('conversations', workspaceId ? `workspace_id=eq.${workspaceId}` : null, () => {
    void queryClient.invalidateQueries({ queryKey: qk.inboxUnread(workspaceId) })
  })

  return data ?? 0
}
