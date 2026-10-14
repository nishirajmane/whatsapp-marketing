import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { ThemeContext, type ResolvedTheme, type Theme } from './contexts'

const THEME_STORAGE_KEY = 'nudge-theme'
const LEGACY_THEME_STORAGE_KEY = 'kynzora-theme'
const META_COLORS: Record<ResolvedTheme, string> = { light: '#FFFFFF', dark: '#0B141A' }

function readStoredTheme(): Theme {
  try {
    let v = localStorage.getItem(THEME_STORAGE_KEY)
    if (v === null) {
      // One-time migration from the pre-rename key.
      v = localStorage.getItem(LEGACY_THEME_STORAGE_KEY)
      if (v === 'light' || v === 'dark' || v === 'system') localStorage.setItem(THEME_STORAGE_KEY, v)
    }
    if (v === 'light' || v === 'dark' || v === 'system') return v
  } catch {
    /* storage blocked */
  }
  return 'system'
}

function systemPrefersDark() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
}

function applyTheme(resolved: ResolvedTheme) {
  const root = document.documentElement
  // Disable transitions for one frame so colours switch instantly.
  const style = document.createElement('style')
  style.textContent = '*,*::before,*::after{transition:none!important}'
  document.head.appendChild(style)
  root.classList.toggle('dark', resolved === 'dark')
  root.style.colorScheme = resolved
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', META_COLORS[resolved]))
  void window.getComputedStyle(document.body).opacity // force reflow
  window.requestAnimationFrame(() => style.remove())
}

/**
 * Light / dark / system theme, persisted in localStorage (`nudge-theme`).
 * index.html contains a matching inline script so there is no flash on load.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readStoredTheme)
  const [systemDark, setSystemDark] = useState(systemPrefersDark)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setSystemDark(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const resolvedTheme: ResolvedTheme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme

  useEffect(() => {
    applyTheme(resolvedTheme)
  }, [resolvedTheme])

  // Sync across tabs.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) setThemeState(readStoredTheme())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const setTheme = useCallback((next: Theme) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      /* ignore */
    }
    setThemeState(next)
  }, [])

  const value = useMemo(() => ({ theme, resolvedTheme, setTheme }), [theme, resolvedTheme, setTheme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
