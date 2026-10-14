import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Inbox, RotateCcw, SearchX, Webhook } from 'lucide-react'

import { Tabs, TabsList, TabsTrigger } from '@/components/animate-ui/components/radix/tabs'
import { EmptyState } from '@/components/shared/EmptyState'
import { SearchInput } from '@/components/shared/SearchInput'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useInboxUnread } from '@/hooks/useInboxUnread'
import { useRealtime } from '@/hooks/useRealtime'
import { useWorkspace, useWorkspaceId } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { qk } from '@/lib/queryKeys'
import type { Conversation } from '@/lib/types'
import { patchConversationCaches, useConversations, type InboxContact, type InboxFilter } from '../useInbox'
import { ConversationListItem } from './ConversationListItem'

const FILTERS: { value: InboxFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
]

export function ConversationListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="space-y-1 px-2" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-3 py-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="flex justify-between gap-4">
              <Skeleton className="h-3.5 w-2/5" />
              <Skeleton className="h-3 w-8" />
            </div>
            <Skeleton className="h-3 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** First-run guidance shown when the workspace has no conversations at all. */
export function NoConversationsYet({ compact }: { compact?: boolean }) {
  const { canManage } = useWorkspace()
  return (
    <EmptyState
      icon={Inbox}
      variant={compact ? 'plain' : 'card'}
      size={compact ? 'sm' : 'lg'}
      title="No conversations yet"
      description="When customers message your WhatsApp number — or reply to a campaign — their chats appear here in real time. Make sure the webhook is configured in Meta so inbound messages reach Kynzora Reach."
      action={
        canManage ? (
          <Button asChild variant="outline" size="sm">
            <Link to="/settings?tab=webhook">
              <Webhook /> Webhook setup
            </Link>
          </Button>
        ) : null
      }
    />
  )
}

type Props = {
  activeId: string | undefined
  filter: InboxFilter
  search: string
  onFilterChange: (f: InboxFilter) => void
  onSearchChange: (s: string) => void
}

export function ConversationList({ activeId, filter, search, onFilterChange, onSearchChange }: Props) {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  const unreadTotal = useInboxUnread()
  const query = useConversations({ filter, search })
  const { data, isPending, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = query
  const items = data?.pages.flat() ?? []

  // Live updates: patch rows in place, refetch lists the row newly belongs to.
  useRealtime<Conversation>('conversations', `workspace_id=eq.${ws}`, (payload) => {
    if (payload.eventType === 'DELETE') {
      void queryClient.invalidateQueries({ queryKey: qk.conversations(ws) })
      return
    }
    const row = payload.new
    const missing = patchConversationCaches(queryClient, ws, row.id, (c) => ({
      ...row,
      contact:
        c.contact && row.last_message_direction === 'inbound' && row.last_message_at
          ? ({ ...c.contact, last_inbound_at: row.last_message_at } satisfies InboxContact)
          : c.contact,
    }), row)
    if (payload.eventType === 'INSERT' || missing.length) {
      for (const key of payload.eventType === 'INSERT' ? [qk.conversations(ws)] : missing) {
        void queryClient.invalidateQueries({ queryKey: key, exact: payload.eventType !== 'INSERT' })
      }
    }
  })

  // Infinite scroll sentinel.
  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasNextPage) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage()
      },
      { rootMargin: '240px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const isFiltered = filter !== 'all' || !!search

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-3 border-b px-3 pt-3 pb-3 md:px-4 md:pt-4">
        <div className="flex items-center justify-between gap-2 max-md:hidden">
          <h1 className="text-lg font-semibold tracking-tight">Inbox</h1>
          {unreadTotal ? (
            <span className="font-numeric text-xs text-muted-foreground">{unreadTotal} unread</span>
          ) : null}
        </div>
        <SearchInput
          value={search}
          onSearch={onSearchChange}
          placeholder="Search name or phone…"
          aria-label="Search conversations"
          className="sm:max-w-none"
        />
        <Tabs value={filter} onValueChange={(v) => onFilterChange(v as InboxFilter)}>
          <TabsList className="grid h-10 w-full grid-cols-4 rounded-lg p-1 md:h-9" aria-label="Filter conversations">
            {FILTERS.map((f) => (
              <TabsTrigger key={f.value} value={f.value} className="h-full gap-1 rounded-md px-1 text-xs sm:text-[13px]">
                {f.label}
                {f.value === 'unread' && unreadTotal ? (
                  <span className="rounded-full bg-primary px-1.5 font-numeric text-[10px] leading-4 text-primary-foreground">
                    {unreadTotal > 99 ? '99+' : unreadTotal}
                  </span>
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-2" aria-busy={isPending}>
        {isPending ? (
          <ConversationListSkeleton />
        ) : isError ? (
          <EmptyState
            variant="plain"
            size="sm"
            icon={AlertTriangle}
            title="Couldn’t load conversations"
            description={getErrorMessage(error)}
            action={
              <Button size="sm" variant="outline" onClick={() => void refetch()}>
                <RotateCcw /> Retry
              </Button>
            }
          />
        ) : !items.length ? (
          isFiltered ? (
            <EmptyState
              variant="plain"
              size="sm"
              icon={SearchX}
              title={search ? 'No matches' : `No ${filter} conversations`}
              description={search ? `Nothing matches “${search}”.` : 'You’re all caught up.'}
              action={
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    onSearchChange('')
                    onFilterChange('all')
                  }}
                >
                  Show all
                </Button>
              }
            />
          ) : (
            <NoConversationsYet compact />
          )
        ) : (
          <nav aria-label="Conversations">
            <ul className="space-y-0.5 px-2">
              {items.map((c) => (
                <li key={c.id}>
                  <ConversationListItem conversation={c} active={c.id === activeId} />
                </li>
              ))}
            </ul>
            <div ref={sentinel} className="flex h-12 items-center justify-center">
              {isFetchingNextPage ? <Spinner className="text-muted-foreground" /> : null}
              {!hasNextPage && items.length > 12 ? <span className="text-xs text-muted-foreground">That’s everything</span> : null}
            </div>
          </nav>
        )}
      </div>
    </div>
  )
}
