import { useQuery } from '@tanstack/react-query'

import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import type { Template } from '@/lib/types'
import { useWorkspaceId } from './useWorkspace'

/**
 * APPROVED templates only (the only ones WhatsApp lets you send).
 * Key: `qk.templates(ws, { status: 'APPROVED' })` — invalidated with the `qk.templates(ws)` prefix.
 */
export function useApprovedTemplates({ enabled = true }: { enabled?: boolean } = {}) {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: qk.templates(ws, { status: 'APPROVED' }),
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('templates')
        .select('*')
        .eq('workspace_id', ws)
        .eq('status', 'APPROVED')
        .order('name', { ascending: true })
      if (error) throw error
      return data as Template[]
    },
  })
}
