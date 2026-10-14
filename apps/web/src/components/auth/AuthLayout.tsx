import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { CheckCircle2, ShieldCheck } from 'lucide-react'

import { Logo } from '@/components/brand/Logo'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { BrandIllustration } from './BrandIllustration'

export type AuthLayoutProps = {
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  /** below the form (e.g. "Don't have an account? Sign up") */
  footer?: ReactNode
  /** document.title prefix */
  pageTitle: string
}

const POINTS = ['Official WhatsApp Business Platform', 'Campaigns, inbox & automations in one place', 'Built-in opt-out & 24h-window compliance']

/** Split-screen auth layout: form on the left, animated brand panel on the right (stacks on mobile). */
export function AuthLayout({ title, description, children, footer, pageTitle }: AuthLayoutProps) {
  useEffect(() => {
    document.title = `${pageTitle} · Kynzora Reach`
  }, [pageTitle])

  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* form column */}
      <div className="relative flex flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-8 sm:px-10">
        <div className="flex items-center justify-between">
          <Link to="/login" className="rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none" aria-label="Kynzora Reach">
            <Logo size={30} />
          </Link>
          <ThemeToggle />
        </div>

        <main className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[400px] animate-fade-up">
            <div className="mb-7 space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]">{title}</h1>
              {description ? <p className="text-sm text-pretty text-muted-foreground">{description}</p> : null}
            </div>
            {children}
            {footer ? <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div> : null}
          </div>
        </main>

        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground lg:justify-start">
          <ShieldCheck className="size-3.5 text-primary" aria-hidden />
          Secured by Supabase Auth · © {new Date().getFullYear()} Kynzora
        </p>
      </div>

      {/* brand column */}
      <aside className="relative overflow-hidden bg-[oklch(0.22_0.045_168)] text-white lg:m-3 lg:rounded-3xl">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,oklch(0.55_0.14_163/0.55),transparent_55%),radial-gradient(ellipse_at_bottom_left,oklch(0.75_0.15_75/0.25),transparent_50%)]" />
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.18] [background-image:radial-gradient(oklch(1_0_0/0.35)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
        />
        <div className="relative flex h-full flex-col justify-between gap-10 px-6 py-10 sm:px-12 lg:px-14 lg:py-14">
          <div className="max-w-md space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-emerald-200 ring-1 ring-white/15">
              <span className="size-1.5 rounded-full bg-amber-300" /> WhatsApp marketing, done right
            </span>
            <h2 className="text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-3xl xl:text-[2.1rem]">
              Reach every customer where they already are.
            </h2>
            <ul className="hidden space-y-2 text-sm text-white/75 sm:block">
              {POINTS.map((p) => (
                <li key={p} className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-300" aria-hidden /> {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex justify-center px-6 pb-6 sm:px-14">
            <BrandIllustration />
          </div>
        </div>
      </aside>
    </div>
  )
}
