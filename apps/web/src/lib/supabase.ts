import { createClient } from '@supabase/supabase-js'

import { config } from '@/config'
import type { Database } from './database'
import { migrateLegacyKeys } from './legacyStorage'

const AUTH_STORAGE_KEY = 'nudge-auth'

// Carry existing sessions over from the pre-rename key BEFORE the client reads storage.
migrateLegacyKeys('kynzora-reach-auth', AUTH_STORAGE_KEY)

/**
 * Singleton Supabase client (anon key, RLS-protected).
 * Only imported after `main.tsx` verified the config, so values are present.
 *
 * Rules: always scope queries with `.eq('workspace_id', workspaceId)` and
 * never `select('*')` on `whatsapp_accounts` (use WHATSAPP_ACCOUNT_COLUMNS).
 */
export const supabase = createClient<Database>(config.supabaseUrl, config.supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: AUTH_STORAGE_KEY,
  },
  realtime: {
    params: { eventsPerSecond: 10 },
  },
})

export type SupabaseClient = typeof supabase
