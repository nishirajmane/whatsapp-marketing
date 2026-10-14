import { useId } from 'react'

import { cn } from '@/lib/utils'

export type LogoMarkProps = {
  /** px, default 28 */
  size?: number
  className?: string
  /** Accessible title; omit when a visible wordmark is next to it. */
  title?: string
}

/**
 * Kynzora Reach mark — a chat bubble with an amber "message core"
 * emitting two reach arcs, on an emerald squircle.
 */
export function LogoMark({ size = 28, className, title }: LogoMarkProps) {
  const id = useId().replace(/:/g, '')
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      <defs>
        <linearGradient id={`${id}-bg`} x1="2" y1="1" x2="30" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2fd39a" />
          <stop offset="0.55" stopColor="#0e9f73" />
          <stop offset="1" stopColor="#06694f" />
        </linearGradient>
        <radialGradient id={`${id}-shine`} cx="8" cy="4" r="20" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${id}-bg)`} />
      <rect width="32" height="32" rx="9" fill={`url(#${id}-shine)`} />
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" stroke="#ffffff" strokeOpacity="0.14" />
      {/* bubble */}
      <circle cx="13" cy="16" r="7" fill="#ffffff" />
      <path d="M8.6 20.2 6.3 24.6l4.6-1.9z" fill="#ffffff" />
      {/* message core */}
      <circle cx="13" cy="16" r="2.4" fill="#f5b83d" />
      {/* reach arcs */}
      <path d="M20.66 9.57a10 10 0 0 1 0 12.86" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
      <path d="M23.72 7a14 14 0 0 1 0 18" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export type LogoProps = {
  /** 'full' = mark + wordmark, 'mark' = icon only, 'wordmark' = text only */
  variant?: 'full' | 'mark' | 'wordmark'
  /** mark size in px (wordmark scales with it), default 28 */
  size?: number
  className?: string
  /** hide "Reach" (e.g. in very tight spaces) */
  compact?: boolean
}

/**
 * Brand logo. Use `variant="mark"` in the collapsed sidebar / favicon-sized spots.
 *
 * @example <Logo /> · <Logo variant="mark" size={24} /> · <Logo size={36} />
 */
export function Logo({ variant = 'full', size = 28, className, compact = false }: LogoProps) {
  const fontSize = Math.round(size * 0.6)
  const wordmark = (
    <span
      className="inline-flex items-baseline gap-[0.28em] leading-none font-semibold tracking-[-0.02em] whitespace-nowrap text-foreground"
      style={{ fontSize }}
    >
      Kynzora
      {!compact && <span className="font-medium text-primary">Reach</span>}
    </span>
  )
  if (variant === 'mark') return <LogoMark size={size} className={className} title="Kynzora Reach" />
  if (variant === 'wordmark')
    return (
      <span className={cn('inline-flex', className)} aria-label="Kynzora Reach">
        {wordmark}
      </span>
    )
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)} aria-label="Kynzora Reach">
      <LogoMark size={size} />
      {wordmark}
    </span>
  )
}
