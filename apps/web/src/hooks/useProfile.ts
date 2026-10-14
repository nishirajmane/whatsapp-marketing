import { useQuery } from '@tanstack/react-query'

import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import { useAuth } from './useAuth'

/** Current user's `profiles` row (full name, email). Key: qk.profile(userId). */
export function useProfile() {
  const { user } = useAuth()
  return useQuery({
    queryKey: qk.profile(user?.id),
    enabled: !!user,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name, avatar_url, created_at, updated_at')
        .eq('id', user!.id)
        .maybeSingle()
      if (error) throw error
      return data
    },
  })
}
