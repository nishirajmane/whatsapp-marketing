import type { ComponentType, ReactNode, SVGProps } from 'react'

import { cn } from '@/lib/utils'

export type EmptyStateProps = {
  /** lucide-react icon component (or any SVG component). */
  icon?: ComponentType<SVGProps<SVGSVGElement>>
  title: ReactNode
  description?: ReactNode
  /** Primary/secondary actions (buttons, links). */
  action?: ReactNode
  /** 'card' = dashed bordered panel (default), 'plain' = no border (inside cards/tables) */
  variant?: 'card' | 'plain'
  size?: 'sm' | 'md' | 'lg'
  className?: string
  children?: ReactNode
}

/**
 * Friendly empty / zero / "coming soon" state.
 *
 * @example
 * <EmptyState icon={Users} title="No contacts yet"
 *   description="Import a CSV or add your first contact."
 *   action={<Button>Import CSV</Button>} />
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  variant = 'card',
  size = 'md',
  className,
  children,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'relative flex flex-col items-center justify-center overflow-hidden text-center',
        variant === 'card' && 'rounded-xl border border-dashed bg-card/50',
        size === 'sm' && 'gap-2 px-4 py-8',
        size === 'md' && 'gap-3 px-6 py-12 sm:py-16',
        size === 'lg' && 'gap-4 px-6 py-16 sm:py-24',
        className,
      )}
    >
      {variant === 'card' ? (
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-dots [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_70%)] opacity-60" />
      ) : null}
      {Icon ? (
        <div
          className={cn(
            'relative flex items-center justify-center rounded-2xl border bg-background text-primary-ink shadow-sm',
            size === 'sm' ? 'size-10 [&_svg]:size-5' : 'size-12 [&_svg]:size-6',
          )}
        >
          <Icon aria-hidden />
          <span aria-hidden className="absolute -top-1 -right-1 size-2.5 rounded-full bg-highlight ring-2 ring-background" />
        </div>
      ) : null}
      <div className="relative max-w-md space-y-1.5">
        <h3 className={cn('font-semibold tracking-tight text-foreground', size === 'sm' ? 'text-sm' : 'text-base')}>{title}</h3>
        {description ? <p className="text-sm text-pretty text-muted-foreground">{description}</p> : null}
      </div>
      {action ? <div className="relative mt-2 flex flex-wrap items-center justify-center gap-2">{action}</div> : null}
      {children}
    </div>
  )
}
