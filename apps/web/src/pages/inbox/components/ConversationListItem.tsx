import { memo } from 'react'
import { Link } from 'react-router'
import { CheckCheck, CornerUpRight } from 'lucide-react'

import { ContactAvatar } from '@/components/shared/ContactAvatar'
import { isWindowOpen } from '@/lib/contacts'
import { formatChatListTime, formatDateTime } from '@/lib/format'
import { formatPhone } from '@/lib/phone'
import { stripWhatsAppFormatting } from '@/lib/templates'
import { cn } from '@/lib/utils'
import type { InboxConversation } from '../useInbox'

const PREVIEW_LABELS: Record<string, string> = {
  '[image]': '📷 Photo',
  '[video]': '🎥 Video',
  '[audio]': '🎤 Audio',
  '[document]': '📄 Document',
  '[sticker]': '💟 Sticker',
  '[location]': '📍 Location',
  '[contacts]': '👤 Contact',
  '[reaction]': 'Reaction',
  '[unsupported]': 'Unsupported message',
  '[template]': 'Template message',
}

function previewText(preview: string | null | undefined) {
  if (!preview) return 'No messages yet'
  return PREVIEW_LABELS[preview] ?? stripWhatsAppFormatting(preview).replace(/\s+/g, ' ')
}

type Props = {
  conversation: InboxConversation
  active: boolean
}

export const ConversationListItem = memo(function ConversationListItem({ conversation: c, active }: Props) {
  const name = c.contact?.name?.trim() || formatPhone(c.contact?.phone) || 'Unknown contact'
  const unread = c.unread_count > 0
  const outbound = c.last_message_direction === 'outbound'
  const windowOpen = isWindowOpen(c.contact?.last_inbound_at)

  return (
    <Link
      to={`/inbox/${c.id}`}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative flex min-h-[4.5rem] items-center gap-3 rounded-xl px-3 py-2.5 outline-none transition-colors',
        'hover:bg-accent/70 focus-visible:ring-3 focus-visible:ring-ring/50',
        active && 'bg-accent hover:bg-accent',
      )}
    >
      {active ? <span aria-hidden className="absolute top-3 bottom-3 left-0 w-[3px] rounded-full bg-primary" /> : null}
      <ContactAvatar name={c.contact?.name} phone={c.contact?.phone} seed={c.contact_id} size="md" indicator={windowOpen} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <p className={cn('min-w-0 flex-1 truncate text-sm', unread ? 'font-semibold text-foreground' : 'font-medium text-foreground/90')}>
            {name}
          </p>
          <time
            dateTime={c.last_message_at ?? undefined}
            title={formatDateTime(c.last_message_at)}
            className={cn('shrink-0 font-numeric text-[11px]', unread ? 'font-medium text-primary-ink' : 'text-muted-foreground')}
          >
            {formatChatListTime(c.last_message_at)}
          </time>
        </div>
        <div className="mt-0.5 flex items-center gap-2">
          <p className={cn('flex min-w-0 flex-1 items-center gap-1 truncate text-[13px]', unread ? 'text-foreground/85' : 'text-muted-foreground')}>
            {c.last_message_preview ? (
              outbound ? (
                <CheckCheck className="size-3.5 shrink-0 text-muted-foreground" aria-label="You:" />
              ) : (
                <CornerUpRight className="size-3.5 shrink-0 -scale-x-100 text-primary-ink/70" aria-label="Customer:" />
              )
            ) : null}
            <span className="truncate">{previewText(c.last_message_preview)}</span>
          </p>
          {unread ? (
            <span
              className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 font-numeric text-[11px] font-semibold text-primary-foreground"
              aria-label={`${c.unread_count} unread`}
            >
              {c.unread_count > 99 ? '99+' : c.unread_count}
            </span>
          ) : c.status === 'closed' ? (
            <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground uppercase">Closed</span>
          ) : null}
        </div>
      </div>
    </Link>
  )
})
