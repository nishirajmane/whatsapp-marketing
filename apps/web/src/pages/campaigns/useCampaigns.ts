import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useAuth } from '@/hooks/useAuth'
import { useRealtime } from '@/hooks/useRealtime'
import { useWorkspaceId } from '@/hooks/useWorkspace'
import { api } from '@/lib/api'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import type { Audience, Campaign, CampaignStatus, Contact, Tag, VariableMapping } from '@/lib/types'
import { normalizeAudience } from './campaignUtils'

export const CAMPAIGN_COLUMNS =
  'id, workspace_id, name, description, template_id, template_snapshot, status, audience, variables, scheduled_at, started_at, completed_at, total_recipients, sent_count, delivered_count, read_count, failed_count, replied_count, created_by, created_at, updated_at' as const

export type CampaignWithTemplate = Campaign & { template: { name: string; status: string } | null }

function normalize<T extends Campaign>(c: T): T {
  return { ...c, audience: normalizeAudience(c.audience), variables: (c.variables ?? {}) as VariableMapping }
}

/** All campaigns of the workspace (newest first), with live counters via Realtime. */
export function useCampaignList() {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  const key = qk.campaigns(ws, { scope: 'list' })

  useRealtime<Campaign>('campaigns', `workspace_id=eq.${ws}`, (payload) => {
    if (payload.eventType === 'UPDATE' && payload.new && 'id' in payload.new) {
      const row = payload.new as Campaign
      queryClient.setQueryData<CampaignWithTemplate[]>(key, (old) =>
        old?.map((c) => (c.id === row.id ? normalize({ ...c, ...row, template: c.template }) : c)),
      )
      queryClient.setQueryData<Campaign>(qk.campaign(ws, row.id), (old) => (old ? normalize({ ...old, ...row }) : old))
    } else {
      void queryClient.invalidateQueries({ queryKey: qk.campaigns(ws) })
    }
  })

  return useQuery({
    queryKey: key,
    queryFn: async (): Promise<CampaignWithTemplate[]> => {
      const { data, error } = await supabase
        .from('campaigns')
        .select(`${CAMPAIGN_COLUMNS}, template:templates(name, status)`)
        .eq('workspace_id', ws)
        .order('created_at', { ascending: false })
        .limit(500)
      if (error) throw error
      return ((data ?? []) as unknown as CampaignWithTemplate[]).map(normalize)
    },
  })
}

export function useCampaign(id: string | null | undefined, { enabled = true }: { enabled?: boolean } = {}) {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: qk.campaign(ws, id ?? ''),
    enabled: !!id && enabled,
    queryFn: async (): Promise<Campaign | null> => {
      const { data, error } = await supabase.from('campaigns').select(CAMPAIGN_COLUMNS).eq('workspace_id', ws).eq('id', id!).maybeSingle()
      if (error) throw error
      return data ? normalize(data as Campaign) : null
    },
  })
}

export type DraftPayload = {
  name: string
  description: string | null
  template_id: string | null
  audience: Audience
  variables: VariableMapping
  scheduled_at: string | null
}

/** Insert (first save) or update a draft. RLS only allows writes while status = 'draft'. */
export function useSaveDraft() {
  const ws = useWorkspaceId()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string | null; payload: DraftPayload }): Promise<Campaign | null> => {
      if (!id) {
        const { data, error } = await supabase
          .from('campaigns')
          .insert({ ...payload, workspace_id: ws, status: 'draft', created_by: user?.id ?? null })
          .select(CAMPAIGN_COLUMNS)
          .single()
        if (error) throw error
        return normalize(data as Campaign)
      }
      const { data, error } = await supabase
        .from('campaigns')
        .update(payload)
        .eq('id', id)
        .eq('workspace_id', ws)
        .eq('status', 'draft')
        .select(CAMPAIGN_COLUMNS)
        .maybeSingle()
      if (error) throw error
      return data ? normalize(data as Campaign) : null
    },
    onSuccess: (row) => {
      if (row) queryClient.setQueryData(qk.campaign(ws, row.id), row)
      void queryClient.invalidateQueries({ queryKey: qk.campaigns(ws) })
    },
  })
}

export function useDuplicateCampaign() {
  const ws = useWorkspaceId()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (c: Campaign): Promise<Campaign> => {
      const { data, error } = await supabase
        .from('campaigns')
        .insert({
          workspace_id: ws,
          name: `${c.name} (copy)`.slice(0, 120),
          description: c.description,
          template_id: c.template_id,
          audience: normalizeAudience(c.audience),
          variables: c.variables ?? {},
          status: 'draft',
          created_by: user?.id ?? null,
        })
        .select(CAMPAIGN_COLUMNS)
        .single()
      if (error) throw error
      return normalize(data as Campaign)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.campaigns(ws) })
      void queryClient.invalidateQueries({ queryKey: qk.dashboard(ws) })
    },
  })
}

export function useDeleteCampaign() {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from('campaigns')
        .delete({ count: 'exact' })
        .eq('id', id)
        .eq('workspace_id', ws)
        .neq('status', 'sending')
      if (error) throw error
      if (!count) throw new Error('This campaign can’t be deleted right now (it may be sending).')
      return id
    },
    onSuccess: (id) => {
      queryClient.setQueryData<CampaignWithTemplate[]>(qk.campaigns(ws, { scope: 'list' }), (old) => old?.filter((c) => c.id !== id))
      queryClient.removeQueries({ queryKey: qk.campaign(ws, id) })
      void queryClient.invalidateQueries({ queryKey: qk.campaigns(ws) })
      void queryClient.invalidateQueries({ queryKey: qk.dashboard(ws) })
    },
  })
}

export function useCancelCampaign() {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.campaigns.cancel(id),
    onSuccess: ({ campaign }) => {
      queryClient.setQueryData(qk.campaign(ws, campaign.id), normalize(campaign))
      void queryClient.invalidateQueries({ queryKey: qk.campaigns(ws) })
      void queryClient.invalidateQueries({ queryKey: qk.campaignRecipients(ws, campaign.id) })
    },
  })
}

/**
 * Pause (sending/scheduled → paused) or resume (paused → sending/scheduled).
 * Optimistic: the status flips in every cached list and the detail view at once,
 * rolls back on error, and reconciles with the server's campaign on success.
 */
function useTogglePause(action: 'pause' | 'resume') {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (c: Campaign) => (action === 'pause' ? api.campaigns.pause(c.id) : api.campaigns.resume(c.id)),
    onMutate: async (c) => {
      await queryClient.cancelQueries({ queryKey: qk.campaigns(ws) })
      await queryClient.cancelQueries({ queryKey: qk.campaign(ws, c.id) })
      const previousLists = queryClient.getQueriesData<CampaignWithTemplate[]>({ queryKey: qk.campaigns(ws) })
      const previousDetail = queryClient.getQueryData<Campaign>(qk.campaign(ws, c.id))
      // Resume guess: a campaign that never started goes back to scheduled; the server reply corrects it.
      const nextStatus: CampaignStatus = action === 'pause' ? 'paused' : c.started_at ? 'sending' : 'scheduled'
      queryClient.setQueriesData<CampaignWithTemplate[]>({ queryKey: qk.campaigns(ws) }, (old) =>
        Array.isArray(old) ? old.map((r) => (r.id === c.id ? { ...r, status: nextStatus } : r)) : old,
      )
      queryClient.setQueryData<Campaign>(qk.campaign(ws, c.id), (old) => (old ? { ...old, status: nextStatus } : old))
      return { previousLists, previousDetail, id: c.id }
    },
    onError: (_err, _c, ctx) => {
      if (!ctx) return
      for (const [key, data] of ctx.previousLists) queryClient.setQueryData(key, data)
      queryClient.setQueryData(qk.campaign(ws, ctx.id), ctx.previousDetail)
    },
    onSuccess: ({ campaign }) => {
      queryClient.setQueryData(qk.campaign(ws, campaign.id), normalize(campaign))
      queryClient.setQueriesData<CampaignWithTemplate[]>({ queryKey: qk.campaigns(ws) }, (old) =>
        Array.isArray(old) ? old.map((r) => (r.id === campaign.id ? normalize({ ...r, ...campaign, template: r.template }) : r)) : old,
      )
    },
    onSettled: (_data, _err, c) => {
      void queryClient.invalidateQueries({ queryKey: qk.campaigns(ws) })
      void queryClient.invalidateQueries({ queryKey: qk.campaign(ws, c.id) })
      void queryClient.invalidateQueries({ queryKey: qk.campaignRecipients(ws, c.id) })
    },
  })
}

export const usePauseCampaign = () => useTogglePause('pause')
export const useResumeCampaign = () => useTogglePause('resume')

// ───────────────────────── wizard lookups ─────────────────────────

export type SampleContact = Pick<Contact, 'id' | 'name' | 'phone' | 'email' | 'attributes'>

/** Recent contacts for the preview picker + attribute-key suggestions. */
export function useContactSamples() {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: qk.contacts(ws, { scope: 'campaign-samples' }),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contacts')
        .select('id, name, phone, email, attributes')
        .eq('workspace_id', ws)
        .order('created_at', { ascending: false })
        .limit(300)
      if (error) throw error
      const rows = (data ?? []) as SampleContact[]
      const keys = new Set<string>()
      for (const r of rows) for (const k of Object.keys(r.attributes ?? {})) keys.add(k)
      return { samples: rows.slice(0, 20), attributeKeys: [...keys].sort() }
    },
  })
}

export function useTagOptions() {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: [...qk.tags(ws), 'picker'] as const,
    staleTime: 60_000,
    queryFn: async (): Promise<Pick<Tag, 'id' | 'name' | 'color'>[]> => {
      const { data, error } = await supabase.from('tags').select('id, name, color').eq('workspace_id', ws).order('name')
      if (error) throw error
      return data ?? []
    },
  })
}

export type BatchPreview = { eligible: number; daily_cap: number; days: number | null }

/** Eligible contacts left to message, and how many days today's daily cap needs to reach them all. */
export function useBatchPreview(audience: Audience, enabled = true) {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: ['audience-batch', ws, audience] as const,
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<BatchPreview> => {
      const { data, error } = await supabase.rpc('audience_batch_preview', { p_workspace: ws, p_audience: audience })
      if (error) throw error
      return data as unknown as BatchPreview
    },
  })
}

export function useAudienceCount(audience: Audience, enabled = true) {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: qk.audienceCount(ws, audience),
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<number> => {
      const { data, error } = await supabase.rpc('campaign_audience_count', { p_workspace: ws, p_audience: audience })
      if (error) throw error
      return Number(data) || 0
    },
  })
}
