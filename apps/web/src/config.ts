/**
 * Build-time public configuration (Vite `VITE_*` env vars).
 * `main.tsx` checks `configErrors` before booting the app and renders a
 * dedicated config-error screen instead of crashing when values are missing.
 */
const env = import.meta.env

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export const config = {
  supabaseUrl: clean(env.VITE_SUPABASE_URL),
  supabaseAnonKey: clean(env.VITE_SUPABASE_ANON_KEY),
  apiUrl: clean(env.VITE_API_URL).replace(/\/+$/, ''),
  appName: 'Kynzora Reach',
} as const

function isHttpUrl(value: string) {
  try {
    const u = new URL(value)
    return u.protocol === 'https:' || u.protocol === 'http:'
  } catch {
    return false
  }
}

/** Human-readable list of configuration problems (empty = OK). */
export const configErrors: { key: string; message: string }[] = [
  !config.supabaseUrl
    ? { key: 'VITE_SUPABASE_URL', message: 'is missing' }
    : !isHttpUrl(config.supabaseUrl)
      ? { key: 'VITE_SUPABASE_URL', message: 'is not a valid URL' }
      : null,
  !config.supabaseAnonKey ? { key: 'VITE_SUPABASE_ANON_KEY', message: 'is missing' } : null,
  !config.apiUrl
    ? { key: 'VITE_API_URL', message: 'is missing' }
    : !isHttpUrl(config.apiUrl)
      ? { key: 'VITE_API_URL', message: 'is not a valid URL' }
      : null,
].filter((e): e is { key: string; message: string } => e !== null)

export const isConfigValid = configErrors.length === 0
