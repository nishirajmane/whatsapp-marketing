import { Settings2 } from 'lucide-react'

import { Logo } from '@/components/brand/Logo'
import { configErrors } from '@/config'

/**
 * Shown instead of the app when required VITE_* env vars are missing.
 * Must not import supabase (the client would throw without a URL).
 */
export function ConfigErrorScreen() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-4">
      <div className="w-full max-w-lg rounded-2xl border bg-card p-6 shadow-lg sm:p-8">
        <Logo size={30} />
        <div className="mt-8 flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-warning/12 text-warning">
            <Settings2 className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold tracking-tight">Configuration required</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              This build of Kynzora Reach is missing environment variables, so it can’t connect to its backend.
            </p>
          </div>
        </div>
        <ul className="mt-6 divide-y rounded-xl border bg-muted/40 text-sm">
          {configErrors.map((e) => (
            <li key={e.key} className="flex items-center justify-between gap-3 px-4 py-3">
              <code className="truncate font-mono text-[13px] font-medium">{e.key}</code>
              <span className="shrink-0 text-destructive">{e.message}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 space-y-2 text-sm text-muted-foreground">
          <p>
            <strong className="font-medium text-foreground">Local dev:</strong> copy <code className="font-mono">apps/web/.env.example</code> to{' '}
            <code className="font-mono">.env.local</code> and fill in the values, then restart <code className="font-mono">npm run dev</code>.
          </p>
          <p>
            <strong className="font-medium text-foreground">Production:</strong> set the variables in Cloudflare Pages (or{' '}
            <code className="font-mono">.env.production</code>) and redeploy — Vite inlines them at build time.
          </p>
        </div>
      </div>
    </main>
  )
}
