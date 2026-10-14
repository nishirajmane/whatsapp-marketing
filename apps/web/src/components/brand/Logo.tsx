import { useId } from 'react'

import { cn } from '@/lib/utils'

/**
 * Nudge brand marks.
 *
 * Mark: a friendly speech bubble with a forward arrow cut into it — "a message, nudged on its way".
 * Wordmark: lowercase `nudge` in Geist 600, tracking -0.05em, colour from currentColor.
 */

export type LogoTone = 'brand' | 'tile' | 'mono'

export type LogoMarkProps = {
  /** px, default 28 */
  size?: number
  className?: string
  /** Accessible title; omit when a visible wordmark is next to it. */
  title?: string
  /**
   * 'brand' — solid WhatsApp-green bubble, near-black arrow (default)
   * 'tile'  — near-black rounded tile with the green bubble (app-icon style)
   * 'mono'  — bare bubble in currentColor, arrow cut out (one-colour use)
   */
  tone?: LogoTone
  /** Gently pushes the arrow forward (loaders, empty states). Respects reduced motion. */
  animated?: boolean
}

const BUBBLE =
  'M16 5.5c5.8 0 10.5 4.2 10.5 9.5S21.8 24.5 16 24.5c-1.4 0-2.7-.2-3.9-.7L7 26l1.4-4.3C6.8 20 5.5 17.7 5.5 15 5.5 9.7 10.2 5.5 16 5.5Z'
const ARROW_SHAFT = 'M11.4 15h8.8'
const ARROW_HEAD = 'M16.6 11l4 4-4 4'

export function LogoMark({ size = 28, className, title, tone = 'brand', animated = false }: LogoMarkProps) {
  const id = useId().replace(/:/g, '')
  const tile = tone === 'tile'
  const mono = tone === 'mono'
  const arrow = (
    <g className={animated ? 'animate-nudge' : undefined}>
      <path d={ARROW_SHAFT} />
      <path d={ARROW_HEAD} />
    </g>
  )

  return (
    <svg
      width={size}
      height={size}
      viewBox={tile ? '0 0 32 32' : '4 4 24 24'}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      <defs>
        {mono ? (
          <mask id={`${id}-m`} maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32">
            <rect width="32" height="32" fill="#fff" />
            <g stroke="#000" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              {arrow}
            </g>
          </mask>
        ) : null}
      </defs>

      {tile ? (
        <>
          <rect width="32" height="32" rx="9.5" fill="#0B141A" />
          <g transform="translate(16 16) scale(1.1) translate(-16 -15.75)">
            <path d={BUBBLE} fill="#25D366" />
            <g stroke="#0B0F0D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              {arrow}
            </g>
          </g>
        </>
      ) : mono ? (
        <path d={BUBBLE} fill="currentColor" mask={`url(#${id}-m)`} />
      ) : (
        <>
          <path d={BUBBLE} fill="#25D366" />
          <g stroke="#0B0F0D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {arrow}
          </g>
        </>
      )}
    </svg>
  )
}

/** Lowercase "nudge" in Geist 600, tight tracking. `height` is the line box; font-size follows it. */
export function Wordmark({ height = 24, className, title }: { height?: number; className?: string; title?: string }) {
  return (
    <span
      className={cn('inline-block shrink-0 leading-none font-semibold whitespace-nowrap', className)}
      style={{ fontSize: Math.round(height * 0.92), letterSpacing: '-0.05em' }}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      nudge
    </span>
  )
}

export type LogoProps = {
  /** 'full' = mark + wordmark, 'mark' = icon only, 'wordmark' = text only, 'stacked' = mark above wordmark */
  variant?: 'full' | 'mark' | 'wordmark' | 'stacked'
  /** mark size in px (wordmark scales with it), default 28 */
  size?: number
  className?: string
  /** icon-only in very tight spaces (same as variant="mark") */
  compact?: boolean
  /** mark colour treatment, see LogoMark */
  tone?: LogoTone
  animated?: boolean
}

/**
 * Brand logo. Use `variant="mark"` in the collapsed sidebar / favicon-sized spots.
 *
 * @example <Logo /> · <Logo variant="mark" size={24} /> · <Logo variant="stacked" size={48} />
 */
export function Logo({ variant = 'full', size = 28, className, compact = false, tone = 'brand', animated = false }: LogoProps) {
  const v = compact && variant === 'full' ? 'mark' : variant
  const wordHeight = Math.round(size * 0.86)

  if (v === 'mark') return <LogoMark size={size} className={className} title="Nudge" tone={tone} animated={animated} />
  if (v === 'wordmark') return <Wordmark height={wordHeight} className={cn('text-foreground', className)} title="Nudge" />
  if (v === 'stacked')
    return (
      <span className={cn('inline-flex flex-col items-center gap-[0.35em]', className)} role="img" aria-label="Nudge" style={{ fontSize: size }}>
        <LogoMark size={size} tone={tone} animated={animated} />
        <Wordmark height={Math.round(size * 0.6)} className="text-foreground" />
      </span>
    )
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)} role="img" aria-label="Nudge">
      <LogoMark size={size} tone={tone} animated={animated} />
      <Wordmark height={wordHeight} className="text-foreground" />
    </span>
  )
}
