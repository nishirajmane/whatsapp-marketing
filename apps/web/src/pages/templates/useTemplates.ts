import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useWorkspaceId } from '@/hooks/useWorkspace'
import { api, type CreateTemplateInput } from '@/lib/api'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import { TEMPLATE_LANGUAGES } from '@/lib/templates'
import type { Template, TemplateCategory } from '@/lib/types'

export const TEMPLATE_COLUMNS =
  'id, workspace_id, meta_template_id, name, language, category, status, parameter_format, components, rejected_reason, quality_score, synced_at, created_at, updated_at' as const

/** Every template in the workspace (lists are small — filtered client-side). */
export function useTemplates() {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: qk.templates(ws, { scope: 'all' }),
    queryFn: async (): Promise<Template[]> => {
      const { data, error } = await supabase
        .from('templates')
        .select(TEMPLATE_COLUMNS)
        .eq('workspace_id', ws)
        .order('updated_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Template[]
    },
  })
}

export function useSyncTemplates() {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.templates.sync,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: qk.templates(ws) })
      void queryClient.invalidateQueries({ queryKey: qk.dashboard(ws) })
    },
  })
}

export function useDeleteTemplate() {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.templates.remove(id),
    onSuccess: (_, id) => {
      queryClient.setQueriesData<Template[]>({ queryKey: qk.templates(ws) }, (old) =>
        Array.isArray(old) ? old.filter((t) => t.id !== id) : old,
      )
      void queryClient.invalidateQueries({ queryKey: qk.templates(ws) })
    },
  })
}

export function useCreateTemplate() {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateTemplateInput) => api.templates.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.templates(ws) })
      void queryClient.invalidateQueries({ queryKey: qk.dashboard(ws) })
    },
  })
}

export const CATEGORY_INFO: Record<TemplateCategory, { label: string; description: string; pricing: string }> = {
  MARKETING: {
    label: 'Marketing',
    description: 'Promotions, offers, product launches, newsletters and re-engagement.',
    pricing: 'Highest per-conversation rate; varies by recipient country.',
  },
  UTILITY: {
    label: 'Utility',
    description: 'Order updates, booking confirmations, account alerts tied to a user action.',
    pricing: 'Lower rate; free inside an open customer-service window.',
  },
  AUTHENTICATION: {
    label: 'Authentication',
    description: 'One-time passcodes for login or verification.',
    pricing: 'Lowest rate; strict format — body is fixed by Meta.',
  },
}

export function languageLabel(code: string) {
  return TEMPLATE_LANGUAGES.find((l) => l.code === code)?.label ?? code
}
