import { AVATAR_COLORS } from '@/lib/constants'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'

export type ContactAvatarProps = {
  name?: string | null
  /** used for the colour hash + fallback initials */
  phone?: string | null
  /** stable id for the colour (defaults to phone/name) */
  seed?: string | null
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  /** online-ish indicator dot (e.g. unread / within 24h window) */
  indicator?: boolean
  className?: string
}

const SIZES = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-12 text-base',
  xl: 'size-16 text-lg',
} as const

function hash(input: string) {
  let h = 0
  for (let i = 0; i < input.length; i++) h = (Math.imul(31, h) + input.charCodeAt(i)) | 0
  return Math.abs(h)
}

/**
 * Initials avatar with a deterministic colour per contact.
 * @example <ContactAvatar name={c.name} phone={c.phone} size="md" />
 */
export function ContactAvatar({ name, phone, seed, size = 'md', indicator, className }: ContactAvatarProps) {
  const key = seed || phone || name || '?'
  const color = AVATAR_COLORS[hash(key) % AVATAR_COLORS.length]
  const text = initials(name || phone, '#')
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-tight select-none',
        SIZES[size],
        color,
        className,
      )}
      aria-hidden
    >
      {text}
      {indicator ? (
        <span className="absolute right-0 bottom-0 size-[28%] min-h-2 min-w-2 rounded-full bg-primary ring-2 ring-background" />
      ) : null}
    </span>
  )
}
