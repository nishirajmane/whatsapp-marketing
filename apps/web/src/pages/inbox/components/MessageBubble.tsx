import { memo, type ReactNode } from 'react'
import { Link } from 'react-router'
import { AlertCircle, ExternalLink, FileText, ListChecks, MapPin, Megaphone, MousePointerClick, RotateCcw, UserRound } from 'lucide-react'

import { WhatsAppBubble } from '@/components/shared/WhatsAppPreview'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatDateTime } from '@/lib/format'
import { formatWhatsAppText } from '@/lib/templates'
import type { Json } from '@/lib/types'
import { cn } from '@/lib/utils'
import type { ThreadMessage } from '../useInbox'
import { MediaAttachment, type MediaKind } from './MediaAttachment'

// ───────────────────────── payload readers (Meta shapes, defensive) ─────────────────────────

type Obj = Record<string, Json | undefined>
const obj = (v: Json | undefined): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const str = (v: Json | undefined): string | null => (typeof v === 'string' && v.trim() ? v : null)
const num = (v: Json | undefined): number | null => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() && !Number.isNaN(Number(v)) ? Number(v) : null)

const MEDIA_KINDS: MediaKind[] = ['image', 'video', 'audio', 'document', 'sticker']

function Meta({ icon: Icon, children }: { icon: typeof MapPin; children: ReactNode }) {
  return (
    <span className="mb-1 flex items-center gap-1 text-[11.5px] font-medium text-wa-meta">
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {children}
    </span>
  )
}

function Text({ text }: { text: string | null }) {
  if (!text) return null
  return <div className="whitespace-pre-wrap">{formatWhatsAppText(text)}</div>
}

function MessageContent({ m }: { m: ThreadMessage }) {
  const p = m.payload ?? {}

  if (MEDIA_KINDS.includes(m.type as MediaKind)) return <Text text={m.body} />

  switch (m.type) {
    case 'text':
      return <Text text={m.body ?? str(obj(p.text)?.body)} />
    case 'template':
      return (
        <>
          <Meta icon={FileText}>
            Template · <span className="truncate font-mono">{m.template_name ?? str(obj(p.template)?.name) ?? 'template'}</span>
          </Meta>
          {m.body ? <Text text={m.body} /> : <p className="text-wa-meta italic">Template message</p>}
        </>
      )
    case 'location': {
      const l = obj(p.location)
      const lat = num(l?.latitude)
      const lng = num(l?.longitude)
      const name = str(l?.name)
      const address = str(l?.address)
      const href = lat !== null && lng !== null ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : null
      return (
        <div className="min-w-48">
          <div className="mb-1.5 flex aspect-[2/1] items-center justify-center rounded-md bg-[radial-gradient(circle_at_50%_45%,color-mix(in_oklch,var(--primary)_18%,transparent),transparent_60%)] bg-black/5 dark:bg-white/8">
            <MapPin className="size-7 fill-rose-500 text-white drop-shadow" aria-hidden />
          </div>
          {name ? <p className="font-medium">{name}</p> : null}
          {address ? <p className="text-[13px] text-wa-meta">{address}</p> : null}
          {!name && !address && lat !== null ? <p className="font-numeric text-[13px]">{`${lat.toFixed(5)}, ${lng?.toFixed(5)}`}</p> : null}
          {href ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-[13px] font-medium text-wa-link hover:underline">
              Open in Maps <ExternalLink className="size-3" aria-hidden />
            </a>
          ) : null}
        </div>
      )
    }
    case 'button':
      return (
        <>
          <Meta icon={MousePointerClick}>Tapped a button</Meta>
          <Text text={m.body ?? str(obj(p.button)?.text)} />
        </>
      )
    case 'interactive': {
      const i = obj(p.interactive)
      const isList = !!obj(i?.list_reply)
      const isForm = !!obj(i?.nfm_reply)
      return (
        <>
          <Meta icon={isList ? ListChecks : MousePointerClick}>{isForm ? 'Submitted a form' : isList ? 'Picked from a list' : 'Tapped a reply button'}</Meta>
          <Text text={m.body ?? str(obj(i?.button_reply)?.title) ?? str(obj(i?.list_reply)?.title)} />
        </>
      )
    }
    case 'contacts':
      return (
        <>
          <Meta icon={UserRound}>Shared contact</Meta>
          <Text text={m.body ?? 'Contact card'} />
        </>
      )
    case 'reaction':
      return (
        <span className="text-[13px] text-wa-meta">
          Reacted <span className="text-lg leading-none">{m.body || str(obj(p.reaction)?.emoji) || '—'}</span> to a message
        </span>
      )
    default:
      return m.body ? <Text text={m.body} /> : <p className="text-wa-meta italic">This message type isn’t supported yet.</p>
  }
}

function mediaFor(m: ThreadMessage) {
  if (!MEDIA_KINDS.includes(m.type as MediaKind)) return undefined
  const media = obj(m.payload?.[m.type])
  return (
    <MediaAttachment
      kind={m.type as MediaKind}
      mediaId={str(media?.id)}
      filename={str(media?.filename)}
      mimeType={str(media?.mime_type)}
    />
  )
}

type Props = {
  message: ThreadMessage
  tail: boolean
  reactions?: string[]
  onRetry?: (m: ThreadMessage) => void
}

export const MessageBubble = memo(function MessageBubble({ message: m, tail, reactions, onRetry }: Props) {
  const out = m.direction === 'outbound'
  const failed = m.status === 'failed'

  return (
    <div className={cn('flex flex-col', out ? 'items-end' : 'items-start', tail ? 'mt-2' : 'mt-0.5')} data-message-id={m.id}>
      {m.campaign_id ? (
        <Link
          to={`/campaigns/${m.campaign_id}`}
          className="mr-1 mb-1 inline-flex items-center gap-1 rounded-full bg-highlight/20 px-2 py-0.5 text-[10.5px] font-medium text-highlight-foreground hover:bg-highlight/30 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:text-highlight"
        >
          <Megaphone className="size-3" aria-hidden /> Campaign
        </Link>
      ) : null}
      <div
        className={cn(
          'relative flex w-full max-w-[88%] sm:max-w-[min(36rem,80%)]',
          out ? 'justify-end' : 'justify-start',
          m.optimistic && m.status === 'pending' && 'opacity-80',
        )}
      >
        <WhatsAppBubble
          direction={m.direction}
          time={m.created_at}
          status={out ? m.status : null}
          tail={tail}
          media={mediaFor(m)}
          className="[&>div]:max-w-full"
        >
          <MessageContent m={m} />
        </WhatsAppBubble>
        {reactions?.length ? (
          <span
            className={cn(
              'absolute -bottom-3 z-[1] flex h-6 items-center gap-0.5 rounded-full border bg-card px-1.5 text-sm shadow-sm',
              out ? 'right-[5.25rem]' : 'left-3',
            )}
            aria-label={`Reactions: ${reactions.join(' ')}`}
          >
            {reactions.join('')}
          </span>
        ) : null}
      </div>
      {reactions?.length ? <span className="h-3" aria-hidden /> : null}
      {failed ? (
        <div className="mt-1 flex items-center gap-2 px-1 text-[11.5px] text-destructive">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-sm font-medium underline-offset-2 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <AlertCircle className="size-3.5" aria-hidden /> Not delivered
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-72 text-pretty">
              {m.error_message || 'WhatsApp rejected this message.'}
              {m.error_code ? <span className="mt-1 block font-mono opacity-70">Code {m.error_code}</span> : null}
              {m.status_updated_at ? <span className="block opacity-70">{formatDateTime(m.status_updated_at)}</span> : null}
            </TooltipContent>
          </Tooltip>
          {m.optimistic && onRetry ? (
            <button
              type="button"
              onClick={() => onRetry(m)}
              className="inline-flex items-center gap-1 rounded-sm font-medium text-foreground/80 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <RotateCcw className="size-3" aria-hidden /> Retry
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
})
