import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { MessageSquareDashed } from 'lucide-react'
import { toast } from 'sonner'

import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'
import { useRealtime } from '@/hooks/useRealtime'
import { useWorkspaceId } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import type { Conversation, ConversationStatus, Message } from '@/lib/types'
import {
  patchContactCache,
  patchConversationCaches,
  useConversation,
  useInboxContact,
  useMessageCache,
  type ThreadMessage,
} from '../useInbox'
import { Composer } from './Composer'
import { MessageList } from './MessageList'
import { SendTemplateDialog } from './SendTemplateDialog'
import { ThreadHeader } from './ThreadHeader'

type Props = {
  conversationId: string
  panelOpen: boolean
  onTogglePanel: () => void
}

export function ThreadView({ conversationId, panelOpen, onTogglePanel }: Props) {
  const ws = useWorkspaceId()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: conversation, isPending, isPlaceholderData } = useConversation(conversationId)
  const contactQuery = useInboxContact(conversation?.contact_id)
  const cache = useMessageCache(conversationId)
  const [templateOpen, setTemplateOpen] = useState(false)
  const retryRef = useRef<((m: ThreadMessage) => void) | null>(null)

  // ── realtime: new messages + status updates for this thread
  useRealtime<Message>('messages', `conversation_id=eq.${conversationId}`, (payload) => {
    if (payload.eventType === 'INSERT') {
      const m = payload.new
      if (m.workspace_id !== ws) return
      cache.upsert(m)
      if (m.direction === 'inbound') patchContactCache(queryClient, ws, m.contact_id, { last_inbound_at: m.created_at })
    } else if (payload.eventType === 'UPDATE') {
      cache.patch(payload.new.id, payload.new)
    } else {
      void queryClient.invalidateQueries({ queryKey: qk.messages(ws, conversationId) })
    }
  })

  // ── conversation updates (shared helper keeps list + detail in sync)
  const setConversation = useMutation({
    mutationFn: async (patch: Partial<Pick<Conversation, 'status' | 'unread_count'>>) => {
      const { error } = await supabase.from('conversations').update(patch).eq('workspace_id', ws).eq('id', conversationId)
      if (error) throw error
    },
    onMutate: (patch) => {
      const prev = queryClient.getQueryData(qk.conversation(ws, conversationId))
      patchConversationCaches(queryClient, ws, conversationId, patch)
      return { prev }
    },
    onError: (err, _patch, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(qk.conversation(ws, conversationId), ctx.prev)
      void queryClient.invalidateQueries({ queryKey: qk.conversations(ws) })
      toast.error(getErrorMessage(err, 'Could not update the conversation'))
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: qk.inboxUnread(ws) })
    },
  })

  // ── mark as read while the thread is visible
  const marking = useRef(false)
  const unread = !isPlaceholderData ? (conversation?.unread_count ?? 0) : 0
  const { mutate: mutateConversation } = setConversation
  const markRead = useCallback(() => {
    if (marking.current || document.visibilityState !== 'visible') return
    marking.current = true
    mutateConversation({ unread_count: 0 }, { onSettled: () => (marking.current = false) })
  }, [mutateConversation])

  useEffect(() => {
    if (unread > 0) markRead()
  }, [unread, markRead])

  useEffect(() => {
    const onVisible = () => {
      const current = queryClient.getQueryData<Conversation | null>(qk.conversation(ws, conversationId))
      if (document.visibilityState === 'visible' && (current?.unread_count ?? 0) > 0) markRead()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [markRead, queryClient, ws, conversationId])

  const toggleStatus = () => {
    if (!conversation) return
    const next: ConversationStatus = conversation.status === 'open' ? 'closed' : 'open'
    setConversation.mutate(
      { status: next },
      { onSuccess: () => toast.success(next === 'closed' ? 'Conversation closed' : 'Conversation reopened') },
    )
  }

  const markUnread = () => {
    marking.current = true // don't immediately re-mark as read
    setConversation.mutate(
      { unread_count: Math.max(1, conversation?.unread_count ?? 0) },
      {
        onSuccess: () => {
          toast.success('Marked as unread')
          navigate('/inbox')
        },
        onSettled: () => (marking.current = false),
      },
    )
  }

  const onRetry = useCallback((m: ThreadMessage) => retryRef.current?.(m), [])

  if (!isPending && !conversation) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <EmptyState
          icon={MessageSquareDashed}
          title="Conversation not found"
          description="It may have been deleted along with its contact, or the link is incorrect."
          action={
            <Button asChild variant="outline">
              <Link to="/inbox">Back to inbox</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const contact = contactQuery.data

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ThreadHeader
        conversation={conversation}
        panelOpen={panelOpen}
        onTogglePanel={onTogglePanel}
        onToggleStatus={toggleStatus}
        onMarkUnread={markUnread}
        statusPending={setConversation.isPending}
      />
      <MessageList conversationId={conversationId} onRetry={onRetry} />
      <Composer
        conversationId={conversationId}
        contact={contact}
        onOpenTemplate={() => setTemplateOpen(true)}
        retryRef={retryRef}
      />
      {contact ? (
        <SendTemplateDialog open={templateOpen} onOpenChange={setTemplateOpen} conversationId={conversationId} contact={contact} />
      ) : null}
    </div>
  )
}
