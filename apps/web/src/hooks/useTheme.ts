import { useContext } from 'react'

import { ThemeContext } from '@/providers/contexts'

/** `{ theme, resolvedTheme, setTheme }` — theme is 'light' | 'dark' | 'system'. */
export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>')
  return ctx
}
