import type { ReactNode } from 'react'
import {
  BadgeCheck,
  ChevronLeft,
  Copy,
  ExternalLink,
  FileText,
  ImageIcon,
  List,
  MapPin,
  MoreVertical,
  Phone,
  Play,
  Reply,
  Video,
} from 'lucide-react'

import { formatChatTime, type DateInput } from '@/lib/format'
import {
  exampleBodyValues,
  exampleHeaderValues,
  formatWhatsAppText,
  parseTemplateComponents,
  renderTemplateText,
  type TemplateValues,
} from '@/lib/templates'
import type { TemplateButton, TemplateComponent } from '@/lib/types'
import { cn } from '@/lib/utils'
import { MessageTicks, type TickStatus } from './MessageTicks'

// ───────────────────────── bubble primitive ─────────────────────────

export type WhatsAppBubbleProps = {
  /** outbound = business (green, right, ticks) · inbound = customer (white, left) */
  direction: 'inbound' | 'outbound'
  children: ReactNode
  time?: DateInput
  status?: TickStatus | null
  /** show the little tail (first bubble in a group) */
  tail?: boolean
  /** rendered flush to the top of the bubble (media) */
  media?: ReactNode
  /** quick-reply / CTA buttons rendered under the bubble */
  buttons?: ReactNode
  className?: string
}

/**
 * A single WhatsApp-style chat bubble (used by WhatsAppPreview; reusable in the Inbox thread).
 */
export function WhatsAppBubble({ direction, children, time, status, tail = true, media, buttons, className }: WhatsAppBubbleProps) {
  const out = direction === 'outbound'
  return (
    <div className={cn('flex w-full flex-col', out ? 'items-end' : 'items-start', className)}>
      <div
        className={cn(
          'relative max-w-[88%] min-w-[96px] rounded-lg text-[14.2px] leading-[1.35] text-foreground shadow-[0_1px_0.5px_rgb(0_0_0/0.13)]',
          out ? 'bg-wa-bubble-out' : 'bg-wa-bubble-in',
          tail && (out ? 'rounded-tr-none' : 'rounded-tl-none'),
          buttons && 'rounded-b-none',
        )}
      >
        {tail ? (
          <svg
            aria-hidden
            viewBox="0 0 8 13"
            className={cn('absolute top-0 h-[13px] w-2', out ? '-right-2 text-wa-bubble-out' : '-left-2 -scale-x-100 text-wa-bubble-in')}
          >
            <path fill="currentColor" d="M5.188 1H0v11.193l6.467-8.625C7.526 2.156 6.958 1 5.188 1z" />
          </svg>
        ) : null}
        {media ? <div className="p-1 pb-0">{media}</div> : null}
        <div className="px-2 pt-1.5 pb-2 break-words [overflow-wrap:anywhere]">
          {children}
          {/* spacer so the timestamp never overlaps text */}
          <span aria-hidden className="inline-block w-[68px]" />
        </div>
        <span className="absolute right-2 bottom-1 flex items-center gap-1 text-[11px] leading-none text-wa-meta">
          {time !== undefined ? <span className="font-numeric">{formatChatTime(time) || formatChatTime(new Date())}</span> : null}
          {out && status ? <MessageTicks status={status} size={16} /> : null}
        </span>
      </div>
      {buttons ? <div className="flex w-full max-w-[88%] min-w-[96px] flex-col gap-px">{buttons}</div> : null}
    </div>
  )
}

// ───────────────────────── template preview ─────────────────────────

export type WhatsAppPreviewProps = {
  /** Meta template components (templates.components). */
  components: TemplateComponent[] | null | undefined
  /** Values for body placeholders (array by order, or record by name). Defaults to template examples. */
  bodyValues?: TemplateValues
  /** Values for a TEXT header placeholder. */
  headerValues?: TemplateValues
  /** Actual media URL for IMAGE/VIDEO/DOCUMENT headers (else a placeholder is drawn). */
  headerMediaUrl?: string | null
  /** Document filename for DOCUMENT headers. */
  documentName?: string
  /** Business display name in the phone's top bar. */
  businessName?: string | null
  time?: DateInput
  /** Delivery status ticks (business perspective). Default 'read'. */
  status?: TickStatus
  /** 'business' (default): outgoing green bubble with ticks; 'customer': incoming white bubble. */
  perspective?: 'business' | 'customer'
  /** Draw the phone frame (default true). false = just the chat surface. */
  frame?: boolean
  /** Highlight unresolved {{placeholders}} (default true). */
  highlightPlaceholders?: boolean
  /** Use template example values when no values are given (default true). */
  useExamples?: boolean
  className?: string
  /** Optional customer message rendered above (e.g. "STOP" demo). */
  children?: ReactNode
}

function MediaPlaceholder({ format, url, documentName }: { format: string; url?: string | null; documentName?: string }) {
  if (format === 'IMAGE') {
    return url ? (
      <img src={url} alt="" className="aspect-[1.91/1] w-full rounded-md object-cover" loading="lazy" />
    ) : (
      <div className="flex aspect-[1.91/1] w-full items-center justify-center rounded-md bg-gradient-to-br from-primary/15 via-muted to-highlight/20 text-muted-foreground">
        <ImageIcon className="size-8 opacity-70" aria-hidden />
        <span className="sr-only">Image header</span>
      </div>
    )
  }
  if (format === 'VIDEO') {
    return (
      <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-md bg-gradient-to-br from-slate-700 to-slate-900 text-white">
        {url ? <video src={url} className="absolute inset-0 size-full object-cover opacity-80" muted playsInline preload="metadata" /> : <Video className="absolute top-2 left-2 size-4 opacity-70" aria-hidden />}
        <span className="relative flex size-11 items-center justify-center rounded-full bg-black/45 backdrop-blur-sm">
          <Play className="ml-0.5 size-5 fill-current" aria-hidden />
        </span>
      </div>
    )
  }
  if (format === 'DOCUMENT') {
    return (
      <div className="flex items-center gap-2.5 rounded-md bg-black/5 p-2.5 dark:bg-white/8">
        <span className="flex h-9 w-7 shrink-0 items-center justify-center rounded-[3px] bg-rose-500 text-[8px] font-bold text-white">PDF</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium">{documentName || 'document.pdf'}</p>
          <p className="text-[11px] text-wa-meta">PDF · 1 page</p>
        </div>
        <FileText className="size-4 text-wa-meta" aria-hidden />
      </div>
    )
  }
  if (format === 'LOCATION') {
    return (
      <div className="relative flex aspect-[1.91/1] w-full items-center justify-center overflow-hidden rounded-md bg-[linear-gradient(135deg,oklch(0.9_0.04_150)_25%,oklch(0.93_0.03_200)_25%,oklch(0.93_0.03_200)_50%,oklch(0.9_0.04_150)_50%,oklch(0.9_0.04_150)_75%,oklch(0.93_0.03_200)_75%)] bg-[length:24px_24px] dark:opacity-80">
        <MapPin className="size-8 fill-rose-500 text-white drop-shadow" aria-hidden />
      </div>
    )
  }
  return null
}

function buttonIcon(b: TemplateButton) {
  switch (b.type) {
    case 'URL':
      return ExternalLink
    case 'PHONE_NUMBER':
    case 'VOICE_CALL':
      return Phone
    case 'COPY_CODE':
    case 'OTP':
      return Copy
    case 'QUICK_REPLY':
      return Reply
    default:
      return List
  }
}

function buttonLabel(b: TemplateButton) {
  if (b.text) return b.text
  if (b.type === 'COPY_CODE') return 'Copy offer code'
  if (b.type === 'OTP') return 'Copy code'
  return 'Button'
}

function TemplateButtons({ buttons, out }: { buttons: TemplateButton[]; out: boolean }) {
  const bg = out ? 'bg-wa-bubble-out' : 'bg-wa-bubble-in'
  if (!buttons.length) return null
  // WhatsApp shows up to 3 buttons; beyond that "See all options".
  const visible = buttons.length > 3 ? buttons.slice(0, 2) : buttons
  return (
    <>
      {visible.map((b, i) => {
        const Icon = buttonIcon(b)
        return (
          <div
            key={i}
            className={cn(
              'flex min-h-10 items-center justify-center gap-1.5 px-3 py-2 text-center text-[14px] font-medium text-wa-link shadow-[0_1px_0.5px_rgb(0_0_0/0.13)]',
              bg,
              i === visible.length - 1 && buttons.length <= 3 && 'rounded-b-lg',
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{buttonLabel(b)}</span>
          </div>
        )
      })}
      {buttons.length > 3 ? (
        <div className={cn('flex min-h-10 items-center justify-center gap-1.5 rounded-b-lg px-3 py-2 text-[14px] font-medium text-wa-link shadow-[0_1px_0.5px_rgb(0_0_0/0.13)]', bg)}>
          <List className="size-4" aria-hidden />
          See all options
        </div>
      ) : null}
    </>
  )
}

/** Faint WhatsApp-like doodle wallpaper (pure CSS, theme aware). */
function Wallpaper({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'relative bg-wa-wallpaper',
        "before:pointer-events-none before:absolute before:inset-0 before:opacity-[0.07] before:content-[''] dark:before:opacity-[0.05]",
        'before:bg-[radial-gradient(circle_at_20%_20%,currentColor_1.2px,transparent_1.6px),radial-gradient(circle_at_70%_60%,currentColor_1px,transparent_1.4px)] before:bg-[length:28px_28px,36px_36px]',
        className,
      )}
    >
      <div className="relative">{children}</div>
    </div>
  )
}

/**
 * Realistic WhatsApp chat/phone mockup rendering a message template:
 * header (text or media placeholder by format), body with WhatsApp
 * formatting and substituted values, footer, buttons, time + ticks.
 *
 * @example
 * <WhatsAppPreview components={template.components} bodyValues={['Priya', 'KR-1042']}
 *   businessName={account?.verified_name} />
 */
export function WhatsAppPreview({
  components,
  bodyValues,
  headerValues,
  headerMediaUrl,
  documentName,
  businessName,
  time,
  status = 'read',
  perspective = 'business',
  frame = true,
  highlightPlaceholders = true,
  useExamples = true,
  className,
  children,
}: WhatsAppPreviewProps) {
  const t = parseTemplateComponents(components)
  const bodyVals = bodyValues ?? (useExamples ? exampleBodyValues(t.body) : undefined)
  const headerVals = headerValues ?? (useExamples ? exampleHeaderValues(t.header) : undefined)
  const fmt = { highlightPlaceholders }

  const bodyText = renderTemplateText(t.body?.text, bodyVals)
  const headerText = t.header?.format === 'TEXT' ? renderTemplateText(t.header.text, headerVals) : ''
  const isEmpty = !t.body?.text && !t.header && !t.footer?.text && t.buttons.length === 0
  const direction = perspective === 'business' ? 'outbound' : 'inbound'

  const bubble = isEmpty ? (
    <p className="py-10 text-center text-xs text-wa-meta">Your message preview will appear here.</p>
  ) : (
    <WhatsAppBubble
      direction={direction}
      time={time ?? new Date()}
      status={perspective === 'business' ? status : null}
      media={t.header && t.header.format !== 'TEXT' ? <MediaPlaceholder format={t.header.format} url={headerMediaUrl} documentName={documentName} /> : undefined}
      buttons={t.buttons.length ? <TemplateButtons buttons={t.buttons} out={direction === 'outbound'} /> : undefined}
    >
      {headerText ? <p className="mb-1 font-semibold">{formatWhatsAppText(headerText, fmt)}</p> : null}
      {bodyText ? <div>{formatWhatsAppText(bodyText, fmt)}</div> : null}
      {t.footer?.text ? <p className="mt-1.5 text-[12.5px] text-wa-meta">{t.footer.text}</p> : null}
    </WhatsAppBubble>
  )

  const chat = (
    <Wallpaper className={cn('px-3 py-4', frame ? 'min-h-[360px] text-foreground/40' : 'rounded-xl text-foreground/40')}>
      <div className="flex flex-col gap-2 text-foreground">
        <div className="mx-auto mb-1 rounded-md bg-wa-bubble-in/90 px-2.5 py-1 text-[11px] font-medium text-wa-meta shadow-[0_1px_0.5px_rgb(0_0_0/0.1)]">
          Today
        </div>
        {children}
        {bubble}
      </div>
    </Wallpaper>
  )

  if (!frame) return <div className={cn('overflow-hidden', className)}>{chat}</div>

  const name = businessName || 'Your Business'
  return (
    <div
      className={cn(
        'mx-auto w-full max-w-[340px] rounded-[2.25rem] border bg-card p-2 shadow-xl ring-1 ring-black/5 dark:ring-white/5',
        className,
      )}
    >
      <div className="overflow-hidden rounded-[1.8rem] border border-black/5 dark:border-white/5">
        {/* status bar */}
        <div className="flex items-center justify-between bg-primary px-5 pt-2 pb-1 text-[10px] font-semibold text-primary-foreground dark:bg-[oklch(0.25_0.02_170)] dark:text-foreground">
          <span className="font-numeric">9:41</span>
          <span className="h-4 w-16 rounded-full bg-black/80" aria-hidden />
          <span className="flex items-center gap-1" aria-hidden>
            <span className="h-2 w-3 rounded-[2px] border border-current" />
          </span>
        </div>
        {/* chat header */}
        <div className="flex items-center gap-2 bg-primary px-2 pt-1 pb-2 text-primary-foreground dark:bg-[oklch(0.25_0.02_170)] dark:text-foreground">
          <ChevronLeft className="size-5 shrink-0 opacity-90" aria-hidden />
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-semibold">
            {name.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="flex items-center gap-1 truncate text-[13.5px] font-semibold">
              <span className="truncate">{name}</span>
              <BadgeCheck className="size-3.5 shrink-0 fill-sky-500 text-white" aria-label="Verified business" />
            </p>
            <p className="truncate text-[11px] opacity-80">Business account</p>
          </div>
          <Phone className="size-4 opacity-90" aria-hidden />
          <MoreVertical className="size-4 opacity-90" aria-hidden />
        </div>
        {chat}
        {/* composer */}
        <div className="flex items-center gap-2 bg-wa-wallpaper px-2 pt-1 pb-3">
          <div className="h-9 flex-1 rounded-full bg-wa-bubble-in px-4 text-[13px] leading-9 text-wa-meta shadow-[0_1px_0.5px_rgb(0_0_0/0.1)]">
            Message
          </div>
          <span className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground" aria-hidden>
            <svg viewBox="0 0 24 24" className="size-4 fill-current">
              <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z" />
            </svg>
          </span>
        </div>
      </div>
    </div>
  )
}
