import { useMatches } from 'react-router'

import type { RouteHandle } from '@/components/layout/nav'

/** Deepest matched route `handle` with a title (drives top-bar title, breadcrumb, document.title). */
export function useRouteHandle(): RouteHandle | undefined {
  const matches = useMatches()
  for (let i = matches.length - 1; i >= 0; i--) {
    const h = matches[i]?.handle as RouteHandle | undefined
    if (h?.title) return h
  }
  return undefined
}
