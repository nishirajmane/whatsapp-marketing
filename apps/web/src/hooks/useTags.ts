import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import type { Tag, TagColor } from '@/lib/types'
import { TAG_COLOR_NAMES } from '@/lib/constants'
import { useWorkspaceId } from './useWorkspace'

/** All tags of the workspace, sorted by name. Key: `qk.tags(ws)`. */
export function useTags() {
  const ws = useWorkspaceId()
  const query = useQuery({
    queryKey: qk.tags(ws),
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tags')
        .select('id, workspace_id, name, color, created_at')
        .eq('workspace_id', ws)
        .order('name', { ascending: true })
      if (error) throw error
      return data as Tag[]
    },
  })
  const byId = useMemo(() => new Map((query.data ?? []).map((t) => [t.id, t])), [query.data])
  return { ...query, tags: query.data ?? [], byId }
}

/** Pick a colour for a new tag (cycles through the palette). */
export function nextTagColor(existing: Pick<Tag, 'color'>[]): TagColor {
  const used = new Map<string, number>()
  for (const t of existing) used.set(t.color, (used.get(t.color) ?? 0) + 1)
  return [...TAG_COLOR_NAMES].sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0))[0] ?? 'emerald'
}

/** Create a tag (or return the existing one with the same name, case-insensitive). */
export function useCreateTag() {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ name, color }: { name: string; color?: string }): Promise<Tag> => {
      const clean = name.trim().replace(/\s+/g, ' ').slice(0, 40)
      if (!clean) throw new Error('Tag name is required')
      const cached = queryClient.getQueryData<Tag[]>(qk.tags(ws)) ?? []
      const existing = cached.find((t) => t.name.toLowerCase() === clean.toLowerCase())
      if (existing) return existing
      const { data, error } = await supabase
        .from('tags')
        .insert({ workspace_id: ws, name: clean, color: color ?? nextTagColor(cached) })
        .select('id, workspace_id, name, color, created_at')
        .single()
      if (error) {
        if (error.code === '23505') {
          const { data: found } = await supabase
            .from('tags')
            .select('id, workspace_id, name, color, created_at')
            .eq('workspace_id', ws)
            .ilike('name', clean)
            .maybeSingle()
          if (found) return found as Tag
          throw new Error('A tag with this name already exists')
        }
        throw error
      }
      return data as Tag
    },
    onSuccess: (tag) => {
      queryClient.setQueryData<Tag[]>(qk.tags(ws), (old) =>
        old?.some((t) => t.id === tag.id) ? old : [...(old ?? []), tag].sort((a, b) => a.name.localeCompare(b.name)),
      )
    },
  })
}
