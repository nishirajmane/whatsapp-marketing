import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, ArrowDown, Lock, RotateCcw } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { getErrorMessage } from '@/lib/api'
import { formatChatDay } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useMessages, type ThreadMessage } from '../useInbox'
import { reactionTarget } from '../messageUtils'
import { MessageBubble } from './MessageBubble'

const NEAR_BOTTOM_PX = 160
const GROUP_GAP_MS = 5 * 60_000

function dayKey(iso: string) {
  const d = new Date(iso)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

function ThreadSkeleton() {
  return (
    <div className="space-y-3 px-4 py-6" aria-hidden>
      {[60, 40, 72, 52, 36, 64].map((w, i) => (
        <div key={i} className={cn('flex', i % 2 ? 'justify-end' : 'justify-start')}>
          <Skeleton className="h-10 rounded-lg bg-foreground/8" style={{ width: `${w}%`, maxWidth: 420 }} />
        </div>
      ))}
    </div>
  )
}

type Props = {
  conversationId: string
  onRetry: (m: ThreadMessage) => void
  /** Called with the newest message when it changes (e.g. to mark as read). */
  onNewest?: (m: ThreadMessage) => void
}

export function MessageList({ conversationId, onRetry, onNewest }: Props) {
  const { data, isPending, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useMessages(conversationId)
  const scrollRef = useRef<HTMLDivElement>(null)
  const nearBottom = useRef(true)
  const [showJump, setShowJump] = useState(false)
  const [unseen, setUnseen] = useState(0)

  // Chronological list + reactions folded onto their targets.
  const { list, reactions } = useMemo(() => {
    const all = (data?.pages ?? []).flat()
    const asc = [...all].sort((a, b) => a.created_at.localeCompare(b.created_at))
    const byWamid = new Set(asc.map((m) => m.wa_message_id).filter(Boolean) as string[])
    const reactionMap = new Map<string, Map<string, string>>()
    const visible: ThreadMessage[] = []
    for (const m of asc) {
      const r = reactionTarget(m)
      if (r && byWamid.has(r.target)) {
        const perSender = reactionMap.get(r.target) ?? new Map<string, string>()
        if (r.emoji) perSender.set(m.direction, r.emoji)
        else perSender.delete(m.direction)
        reactionMap.set(r.target, perSender)
        continue
      }
      visible.push(m)
    }
    const flat = new Map<string, string[]>()
    for (const [k, v] of reactionMap) if (v.size) flat.set(k, [...v.values()])
    return { list: visible, reactions: flat }
  }, [data])

  const newest = list[list.length - 1]
  const oldest = list[0]

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior })
    setUnseen(0)
  }, [])

  // Initial position: bottom (once per conversation, after the first page renders).
  const didInitialScroll = useRef(false)
  useLayoutEffect(() => {
    if (didInitialScroll.current || !list.length) return
    didInitialScroll.current = true
    scrollToBottom()
  }, [list.length, scrollToBottom])

  // Keep the viewport anchored when older messages are prepended.
  const prevHeight = useRef<{ oldestId?: string; height: number; top: number } | null>(null)
  useLayoutEffect(() => {
    const el = scrollRef.current
    const snap = prevHeight.current
    if (el && snap && snap.oldestId && oldest && snap.oldestId !== oldest.id) {
      el.scrollTop = el.scrollHeight - snap.height + snap.top
    }
    prevHeight.current = null
  }, [oldest])

  const loadOlder = useCallback(() => {
    const el = scrollRef.current
    if (!el || !hasNextPage || isFetchingNextPage) return
    prevHeight.current = { oldestId: oldest?.id, height: el.scrollHeight, top: el.scrollTop }
    void fetchNextPage()
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, oldest?.id])

  // New newest message: follow if near bottom (or if we sent it), else show a pill.
  const lastNewest = useRef<string | undefined>(undefined)
  useLayoutEffect(() => {
    if (!newest) return
    if (lastNewest.current && lastNewest.current !== newest.id) {
      if (nearBottom.current || newest.direction === 'outbound') scrollToBottom('smooth')
      else setUnseen((n) => n + 1)
    }
    lastNewest.current = newest.id
  }, [newest, scrollToBottom])

  useEffect(() => {
    if (newest) onNewest?.(newest)
  }, [newest, onNewest])

  const onScroll = () => {
    const el = scrollRef.current
    if (!el) return
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight
    nearBottom.current = distance < NEAR_BOTTOM_PX
    setShowJump(distance > 400)
    if (nearBottom.current && unseen) setUnseen(0)
    if (el.scrollTop < 120) loadOlder()
  }

  if (isPending) return <div className="min-h-0 flex-1 overflow-hidden bg-wa-wallpaper"><ThreadSkeleton /></div>

  if (isError) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center bg-wa-wallpaper p-6">
        <EmptyState
          icon={AlertTriangle}
          size="sm"
          title="Couldn’t load messages"
          description={getErrorMessage(error)}
          action={
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              <RotateCcw /> Retry
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="absolute inset-0 overflow-y-auto overscroll-contain bg-wa-wallpaper px-3 pt-3 pb-4 sm:px-6"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label="Messages"
      >
        <div className="mx-auto flex max-w-3xl flex-col">
          <div className="flex h-10 items-center justify-center">
            {isFetchingNextPage ? (
              <Spinner className="text-muted-foreground" />
            ) : hasNextPage ? (
              <Button variant="ghost" size="xs" className="text-wa-meta" onClick={loadOlder}>
                Load older messages
              </Button>
            ) : (
              <p className="mx-auto flex max-w-sm items-center gap-1.5 rounded-lg bg-wa-bubble-in/80 px-3 py-1.5 text-center text-[11.5px] text-wa-meta shadow-[0_1px_0.5px_rgb(0_0_0/0.08)]">
                <Lock className="size-3 shrink-0" aria-hidden /> Start of conversation · messages are sent through the WhatsApp Business Platform.
              </p>
            )}
          </div>

          {!list.length ? (
            <p className="mx-auto mt-10 rounded-lg bg-wa-bubble-in px-3 py-2 text-sm text-wa-meta shadow-sm">No messages in this conversation yet.</p>
          ) : null}

          {list.map((m, i) => {
            const prev = list[i - 1]
            const newDay = !prev || dayKey(prev.created_at) !== dayKey(m.created_at)
            const tail =
              newDay ||
              !prev ||
              prev.direction !== m.direction ||
              new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() > GROUP_GAP_MS
            return (
              <Fragment key={m.id}>
                {newDay ? (
                  <div className="sticky top-0 z-[2] my-3 flex justify-center">
                    <span className="rounded-lg bg-wa-bubble-in px-2.5 py-1 text-[11.5px] font-medium text-wa-meta shadow-[0_1px_0.5px_rgb(0_0_0/0.1)]">
                      {formatChatDay(m.created_at)}
                    </span>
                  </div>
                ) : null}
                <MessageBubble
                  message={m}
                  tail={tail}
                  reactions={m.wa_message_id ? reactions.get(m.wa_message_id) : undefined}
                  onRetry={onRetry}
                />
              </Fragment>
            )
          })}
        </div>
      </div>

      {showJump || unseen ? (
        <button
          type="button"
          onClick={() => scrollToBottom('smooth')}
          className="absolute right-4 bottom-4 z-10 flex h-10 items-center gap-1.5 rounded-full border bg-card px-3 text-sm font-medium shadow-lg transition-transform hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          aria-label={unseen ? `${unseen} new messages — jump to latest` : 'Jump to latest message'}
        >
          {unseen ? <span className="rounded-full bg-primary px-1.5 font-numeric text-[11px] text-primary-foreground">{unseen}</span> : null}
          <ArrowDown className="size-4" aria-hidden />
        </button>
      ) : null}
    </div>
  )
}
