import { useSyncExternalStore } from 'react'

/** Reactive `window.matchMedia(query).matches`. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** < md (768px) — matches the mobile shell (bottom tab bar). */
export function useIsMobile(): boolean {
  return useMediaQuery('(max-width: 767.98px)')
}

/** prefers-reduced-motion: reduce */
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery('(prefers-reduced-motion: reduce)')
}
