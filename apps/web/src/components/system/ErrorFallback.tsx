import { useState } from 'react'
import { ChevronDown, RotateCcw, TriangleAlert } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** Vite throws this when a lazy chunk from an older deploy is gone. */
export function isChunkLoadError(error: unknown) {
  const msg = error instanceof Error ? error.message : String(error ?? '')
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk/i.test(msg)
}

export type ErrorFallbackProps = {
  error: unknown
  onRetry?: () => void
  title?: string
  className?: string
  /** fill the viewport (router-level errors) */
  fullScreen?: boolean
}

/** Friendly error panel with retry + collapsible technical details. */
export function ErrorFallback({ error, onRetry, title, className, fullScreen }: ErrorFallbackProps) {
  const [open, setOpen] = useState(false)
  const chunk = isChunkLoadError(error)
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : 'Unknown error'

  return (
    <div className={cn('flex items-center justify-center p-4', fullScreen ? 'min-h-dvh' : 'min-h-[50vh]', className)} role="alert">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <TriangleAlert className="size-6" aria-hidden />
        </div>
        <h2 className="mt-4 text-lg font-semibold tracking-tight">
          {title ?? (chunk ? 'A new version is available' : 'Something went wrong')}
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {chunk
            ? 'Kynzora Reach was updated while this tab was open. Reload to get the latest version.'
            : 'This part of the page crashed. You can try again — your data is safe.'}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {chunk ? (
            <Button onClick={() => window.location.reload()}>
              <RotateCcw /> Reload
            </Button>
          ) : (
            <>
              {onRetry ? (
                <Button onClick={onRetry}>
                  <RotateCcw /> Try again
                </Button>
              ) : null}
              <Button variant="outline" onClick={() => window.location.reload()}>
                Reload page
              </Button>
            </>
          )}
        </div>
        {!chunk ? (
          <div className="mt-5 text-left">
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              className="mx-auto flex items-center gap-1 rounded text-xs text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              aria-expanded={open}
            >
              Technical details <ChevronDown className={cn('size-3 transition-transform', open && 'rotate-180')} />
            </button>
            {open ? (
              <pre className="mt-2 max-h-40 overflow-auto rounded-lg border bg-muted/50 p-3 font-mono text-[11px] whitespace-pre-wrap text-muted-foreground">
                {message}
              </pre>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}
