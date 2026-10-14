import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { useWorkspaceId } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import type { Automation, Template } from '@/lib/types'

export type AutomationTemplate = Pick<Template, 'id' | 'name' | 'status' | 'language' | 'category' | 'components' | 'parameter_format'>
export type AutomationWithTemplate = Automation & { template: AutomationTemplate | null }

export type AutomationInput = Pick<
  Automation,
  | 'name'
  | 'trigger_type'
  | 'keywords'
  | 'match_type'
  | 'response_type'
  | 'response_text'
  | 'template_id'
  | 'template_variables'
  | 'is_active'
  | 'priority'
>

const COLUMNS =
  'id, workspace_id, name, trigger_type, keywords, match_type, response_type, response_text, template_id, template_variables, is_active, priority, run_count, last_run_at, created_at, updated_at, template:templates(id, name, status, language, category, components, parameter_format)' as const

/** Same order the API evaluates rules in: priority desc, then oldest first. */
export function useAutomations() {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: qk.automations(ws),
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('automations')
        .select(COLUMNS)
        .eq('workspace_id', ws)
        .order('priority', { ascending: false })
        .order('created_at', { ascending: true })
        .abortSignal(signal)
      if (error) throw error
      return (data ?? []) as unknown as AutomationWithTemplate[]
    },
  })
}

export function useAutomationMutations() {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  const key = qk.automations(ws)
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: key })

  const save = useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: AutomationInput }) => {
      if (id) {
        const { error } = await supabase.from('automations').update(input).eq('workspace_id', ws).eq('id', id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('automations').insert({ ...input, workspace_id: ws })
        if (error) throw error
      }
    },
    onSettled: invalidate,
  })

  const toggle = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from('automations').update({ is_active }).eq('workspace_id', ws).eq('id', id)
      if (error) throw error
    },
    onMutate: async ({ id, is_active }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const prev = queryClient.getQueryData<AutomationWithTemplate[]>(key)
      queryClient.setQueryData<AutomationWithTemplate[]>(key, (old) => old?.map((a) => (a.id === id ? { ...a, is_active } : a)))
      return { prev }
    },
    onError: (err, _v, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(key, ctx.prev)
      toast.error(getErrorMessage(err, 'Could not update the automation'))
    },
    onSuccess: (_d, v) => toast.success(v.is_active ? 'Automation turned on' : 'Automation paused'),
    onSettled: invalidate,
  })

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('automations').delete().eq('workspace_id', ws).eq('id', id)
      if (error) throw error
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: key })
      const prev = queryClient.getQueryData<AutomationWithTemplate[]>(key)
      queryClient.setQueryData<AutomationWithTemplate[]>(key, (old) => old?.filter((a) => a.id !== id))
      return { prev }
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(key, ctx.prev)
    },
    onSettled: invalidate,
  })

  const duplicate = useMutation({
    mutationFn: async (a: AutomationWithTemplate) => {
      const { error } = await supabase.from('automations').insert({
        workspace_id: ws,
        name: `${a.name} (copy)`.slice(0, 80),
        trigger_type: a.trigger_type,
        keywords: a.keywords,
        match_type: a.match_type,
        response_type: a.response_type,
        response_text: a.response_text,
        template_id: a.template_id,
        template_variables: a.template_variables,
        priority: a.priority,
        is_active: false,
      })
      if (error) throw error
    },
    onSuccess: () => toast.success('Automation duplicated', { description: 'The copy is paused until you turn it on.' }),
    onError: (err) => toast.error(getErrorMessage(err, 'Could not duplicate')),
    onSettled: invalidate,
  })

  return { save, toggle, remove, duplicate }
}
