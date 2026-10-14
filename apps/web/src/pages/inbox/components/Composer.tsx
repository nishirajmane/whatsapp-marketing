import { useInvalidatePlan } from '@/hooks/usePlanUsage'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Clock, FileText, Plug, SendHorizontal, ShieldOff } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useWorkspace, useWorkspaceId } from '@/hooks/useWorkspace'
import { api, ApiError } from '@/lib/api'
import { formatDuration, isWindowOpen, windowRemainingMs } from '@/lib/contacts'
import { qk } from '@/lib/queryKeys'
import type { ContactWithTags } from '@/lib/types'
import { cn } from '@/lib/utils'
import { NOT_STORED_CODES, toastSendError } from '../sendErrors'
import { patchConversationCaches, useMessageCache, type ThreadMessage } from '../useInbox'
import { useNow } from '../useNow'

const MAX_LEN = 4096
/** Drafts survive switching conversations (per tab session). */
const drafts = new Map<string, string>()

type Props = {
  conversationId: string
  contact: ContactWithTags | null | undefined
  onOpenTemplate: () => void
  /** exposes the retry handler to the message list */
  retryRef?: RefObject<((m: ThreadMessage) => void) | null>
}

export function Composer({ conversationId, contact, onOpenTemplate, retryRef }: Props) {
  const ws = useWorkspaceId()
  const { whatsapp } = useWorkspace()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const invalidatePlan = useInvalidatePlan()
  const cache = useMessageCache(conversationId)
  const [text, setText] = useState(() => drafts.get(conversationId) ?? '')
  const ref = useRef<HTMLTextAreaElement>(null)
  const now = useNow()

  const windowOpen = isWindowOpen(contact?.last_inbound_at, now)
  const remaining = windowRemainingMs(contact?.last_inbound_at, now)
  const notConnected = !whatsapp.isLoading && !whatsapp.isWaking && !whatsapp.isConnected && whatsapp.source !== null
  const optedOut = contact?.opt_in_status === 'opted_out'
  const canType = !!contact && windowOpen && !notConnected

  useEffect(() => {
    drafts.set(conversationId, text)
  }, [conversationId, text])

  // Auto-grow up to ~6 lines.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`
  }, [text])

  const send = async (body: string, retryOf?: ThreadMessage) => {
    if (!contact) return
    const trimmed = body.trim()
    if (!trimmed) return
    if (retryOf) cache.remove(retryOf.id)
    const temp: ThreadMessage = {
      id: `temp-${crypto.randomUUID()}`,
      workspace_id: ws,
      conversation_id: conversationId,
      contact_id: contact.id,
      direction: 'outbound',
      type: 'text',
      body: trimmed,
      payload: {},
      wa_message_id: null,
      status: 'pending',
      error_code: null,
      error_message: null,
      campaign_id: null,
      template_name: null,
      sent_by: null,
      created_at: new Date().toISOString(),
      status_updated_at: null,
      optimistic: true,
    }
    cache.upsert(temp)
    if (!retryOf) {
      setText('')
      drafts.delete(conversationId)
    }
    try {
      const { message } = await api.messages.send({ contactId: contact.id, type: 'text', text: trimmed })
      cache.upsert(message, temp.id)
      invalidatePlan()
      patchConversationCaches(queryClient, ws, conversationId, {
        last_message_at: message.created_at,
        last_message_preview: trimmed.slice(0, 160),
        last_message_direction: 'outbound',
      })
    } catch (err) {
      const code = err instanceof ApiError ? err.code : ''
      if (err instanceof ApiError && err.status === 0) {
        // Never reached the server: keep the bubble with a retry action.
        cache.patch(temp.id, { status: 'failed', error_message: 'Couldn’t reach the server. Check your connection and retry.' })
      } else {
        cache.remove(temp.id)
        if (NOT_STORED_CODES.has(code)) {
          if (!retryOf) setText((cur) => cur || trimmed)
        } else {
          // Meta rejected it — the API stored a failed row; show it.
          void queryClient.invalidateQueries({ queryKey: qk.messages(ws, conversationId) })
        }
        if (code === 'WINDOW_CLOSED') void queryClient.invalidateQueries({ queryKey: qk.contact(ws, contact.id) })
      }
      toastSendError(err, { navigate, onWindowClosed: onOpenTemplate })
    }
  }

  useEffect(() => {
    if (retryRef) retryRef.current = (m) => void send(m.body ?? '', m)
  })

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      if (text.trim() && text.length <= MAX_LEN) void send(text)
    }
  }

  if (notConnected) {
    return (
      <div className="flex flex-col gap-2 border-t bg-background px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:px-4">
        <p className="flex flex-1 items-center gap-2 text-sm text-muted-foreground">
          <Plug className="size-4 shrink-0 text-warning" aria-hidden />
          Connect your WhatsApp number to reply from the inbox.
        </p>
        <Button asChild size="sm">
          <Link to="/settings?tab=whatsapp">Connect WhatsApp</Link>
        </Button>
      </div>
    )
  }

  const over = text.length > MAX_LEN

  return (
    <div className="border-t bg-background pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {contact && !windowOpen ? (
        <div role="status" className="flex flex-col gap-2 border-b border-warning/25 bg-warning/8 px-3 py-2.5 sm:flex-row sm:items-center sm:px-4">
          <p className="flex flex-1 items-start gap-2 text-sm">
            <Clock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <span>
              <span className="font-medium">Customer service window closed</span>
              <span className="text-muted-foreground"> — send an approved template. Free-form replies unlock for 24 hours after the customer messages you.</span>
            </span>
          </p>
          <Button size="sm" onClick={onOpenTemplate} disabled={optedOut} className="shrink-0">
            <FileText /> Send template
          </Button>
        </div>
      ) : null}
      {optedOut ? (
        <p className="flex items-center gap-2 border-b bg-destructive/6 px-3 py-2 text-xs text-destructive sm:px-4">
          <ShieldOff className="size-3.5 shrink-0" aria-hidden />
          This contact opted out of marketing messages. Only reply to their questions while the window is open.
        </p>
      ) : null}

      <form
        className="flex items-end gap-2 px-2 pt-2 sm:px-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!over) void send(text)
        }}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onOpenTemplate}
              disabled={!contact || optedOut}
              aria-label="Send a template"
              className="shrink-0 text-muted-foreground"
            >
              <FileText />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Send template</TooltipContent>
        </Tooltip>
        <div
          className={cn(
            'flex min-h-11 min-w-0 flex-1 flex-col rounded-2xl border border-input bg-background px-3.5 py-2 shadow-xs transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:min-h-10 dark:bg-input/30',
            !canType && 'bg-muted/60 opacity-70',
            over && 'border-destructive',
          )}
        >
          <textarea
            ref={ref}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={!canType}
            placeholder={!contact ? 'Loading…' : windowOpen ? 'Type a message' : 'Free-form replies are locked'}
            aria-label="Message"
            aria-describedby={`composer-hint-${conversationId}`}
            className="max-h-[168px] w-full resize-none bg-transparent py-0.5 text-base leading-6 outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed md:text-sm"
          />
        </div>
        <Button type="submit" size="icon" className="shrink-0 rounded-full" disabled={!canType || !text.trim() || over} aria-label="Send message">
          <SendHorizontal />
        </Button>
      </form>
      <p id={`composer-hint-${conversationId}`} className="flex min-h-5 items-center justify-between gap-2 px-4 pt-1 text-[11px] text-muted-foreground sm:px-5">
        <span className="max-sm:hidden">
          <kbd className="font-sans font-medium">Enter</kbd> to send · <kbd className="font-sans font-medium">Shift + Enter</kbd> for a new line
        </span>
        {windowOpen ? (
          <span className={cn('ml-auto flex items-center gap-1', remaining < 2 * 3600_000 && 'text-warning')}>
            <Clock className="size-3" aria-hidden /> Window closes in {formatDuration(remaining)}
          </span>
        ) : null}
        {text.length > MAX_LEN - 500 ? (
          <span className={cn('font-numeric', over && 'font-medium text-destructive')}>
            {text.length}/{MAX_LEN}
          </span>
        ) : null}
      </p>
    </div>
  )
}
