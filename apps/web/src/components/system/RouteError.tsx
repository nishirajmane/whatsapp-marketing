import { isRouteErrorResponse, useNavigate, useRouteError } from 'react-router'

import { Button } from '@/components/ui/button'
import { ErrorFallback } from './ErrorFallback'

/** Router-level `errorElement` (lazy-load failures, loader errors, 404 responses). */
export function RouteError() {
  const error = useRouteError()
  const navigate = useNavigate()

  if (isRouteErrorResponse(error) && error.status === 404) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 p-4 text-center">
        <p className="font-numeric text-5xl font-semibold text-primary-ink">404</p>
        <p className="text-muted-foreground">This page doesn’t exist.</p>
        <Button onClick={() => navigate('/')}>Go home</Button>
      </div>
    )
  }
  return <ErrorFallback error={error} fullScreen onRetry={() => navigate(0)} />
}
