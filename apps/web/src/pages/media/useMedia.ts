import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useWorkspaceId } from '@/hooks/useWorkspace'
import { deleteMedia, MEDIA_COLUMNS, uploadMedia } from '@/lib/media'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import type { MediaAsset } from '@/lib/types'

/** Every media asset in the workspace, newest first (lists are small; filtered client-side). */
export function useMedia() {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: qk.media(ws),
    queryFn: async (): Promise<MediaAsset[]> => {
      const { data, error } = await supabase
        .from('media_assets')
        .select(MEDIA_COLUMNS)
        .eq('workspace_id', ws)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as MediaAsset[]
    },
  })
}

export function useUploadMedia() {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => uploadMedia(ws, file),
    onSuccess: (asset) => {
      queryClient.setQueryData<MediaAsset[]>(qk.media(ws), (old) => (old ? [asset, ...old.filter((a) => a.id !== asset.id)] : old))
      void queryClient.invalidateQueries({ queryKey: qk.media(ws) })
    },
  })
}

export function useDeleteMedia() {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (asset: MediaAsset) => deleteMedia(asset),
    onSuccess: (_, asset) => {
      queryClient.setQueryData<MediaAsset[]>(qk.media(ws), (old) => (old ? old.filter((a) => a.id !== asset.id) : old))
      void queryClient.invalidateQueries({ queryKey: qk.media(ws) })
    },
  })
}
