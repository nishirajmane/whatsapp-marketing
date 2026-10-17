import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { useWorkspaceId } from '@/hooks/useWorkspace'
import { createAutomation, deleteAutomation, getErrorMessage, updateAutomation } from '@/lib/api'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import type { Automation, AutomationInput } from '@/lib/types'

const COLUMNS =
  'id, workspace_id, name, trigger_type, keywords, match_type, trigger_tag_id, steps, cooldown_hours, business_hours, response_type, response_text, template_id, template_variables, is_active, priority, run_count, last_run_at, created_at, updated_at' as const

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
      return (data ?? []) as unknown as Automation[]
    },
  })
}

/** One automation for the builder (`null` id = new automation, query disabled). */
export function useAutomation(id: string | undefined) {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: [...qk.automations(ws), id ?? 'new'] as const,
    enabled: !!id,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.from('automations').select(COLUMNS).eq('workspace_id', ws).eq('id', id!).abortSignal(signal).maybeSingle()
      if (error) throw error
      return (data ?? null) as unknown as Automation | null
    },
  })
}

export function useAutomationMutations() {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  const key = qk.automations(ws)
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: key })

  /** Create (no id) or update (id) through the API, which validates steps and templates. */
  const save = useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: AutomationInput }) => {
      if (id) return (await updateAutomation(id, input)).automation
      return (await createAutomation(input)).automation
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
      const prev = queryClient.getQueryData<Automation[]>(key)
      queryClient.setQueryData<Automation[]>(key, (old) => old?.map((a) => (a.id === id ? { ...a, is_active } : a)))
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
      await deleteAutomation(id)
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: key })
      const prev = queryClient.getQueryData<Automation[]>(key)
      queryClient.setQueryData<Automation[]>(key, (old) => old?.filter((a) => a.id !== id))
      return { prev }
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(key, ctx.prev)
    },
    onSettled: invalidate,
  })

  /** Copies the flow (steps, guards, trigger) under a new name. The copy starts paused. */
  const duplicate = useMutation({
    mutationFn: async (a: Automation) => {
      await createAutomation({
        name: `${a.name} (copy)`.slice(0, 80),
        trigger_type: a.trigger_type,
        keywords: a.keywords,
        match_type: a.match_type,
        trigger_tag_id: a.trigger_tag_id,
        steps: a.steps,
        cooldown_hours: a.cooldown_hours,
        business_hours: a.business_hours,
        priority: a.priority,
        is_active: false,
      })
    },
    onSuccess: () => toast.success('Automation duplicated', { description: 'The copy is paused until you turn it on.' }),
    onError: (err) => toast.error(getErrorMessage(err, 'Could not duplicate')),
    onSettled: invalidate,
  })

  return { save, toggle, remove, duplicate }
}
