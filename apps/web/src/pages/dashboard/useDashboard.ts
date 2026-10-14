import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { useWorkspaceId } from '@/hooks/useWorkspace'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import type { CampaignStatus, DashboardStats } from '@/lib/types'

export const RANGE_OPTIONS = [7, 14, 30] as const
export type RangeDays = (typeof RANGE_OPTIONS)[number]

/** `dashboard_stats(p_workspace, p_days)` — KPIs + daily series. */
export function useDashboardStats(days: number) {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: qk.dashboard(ws, days),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('dashboard_stats', { p_workspace: ws, p_days: days })
      if (error) throw error
      return data as DashboardStats
    },
  })
}

export type SetupStatus = { templates: number; hasInbound: boolean }

/** Extra signals for the setup checklist (template count, any inbound message ever). */
export function useSetupStatus(enabled = true) {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: [...qk.dashboard(ws), 'setup'] as const,
    enabled,
    staleTime: 60_000,
    queryFn: async (): Promise<SetupStatus> => {
      const [templates, inbound] = await Promise.all([
        supabase.from('templates').select('id', { count: 'exact', head: true }).eq('workspace_id', ws),
        supabase.from('messages').select('id').eq('workspace_id', ws).eq('direction', 'inbound').limit(1),
      ])
      if (templates.error) throw templates.error
      if (inbound.error) throw inbound.error
      return { templates: templates.count ?? 0, hasInbound: (inbound.data?.length ?? 0) > 0 }
    },
  })
}

export type RecentCampaign = {
  id: string
  name: string
  status: CampaignStatus
  total_recipients: number
  sent_count: number
  delivered_count: number
  read_count: number
  failed_count: number
  scheduled_at: string | null
  started_at: string | null
  created_at: string
}

export function useRecentCampaigns() {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: qk.campaigns(ws, { recent: 5 }),
    queryFn: async (): Promise<RecentCampaign[]> => {
      const { data, error } = await supabase
        .from('campaigns')
        .select(
          'id, name, status, total_recipients, sent_count, delivered_count, read_count, failed_count, scheduled_at, started_at, created_at',
        )
        .eq('workspace_id', ws)
        .order('created_at', { ascending: false })
        .limit(5)
      if (error) throw error
      return (data ?? []) as RecentCampaign[]
    },
  })
}
