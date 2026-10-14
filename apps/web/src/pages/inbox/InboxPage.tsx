import { useState } from 'react'
import { useParams } from 'react-router'
import { MessagesSquare } from 'lucide-react'

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/animate-ui/components/radix/sheet'
import { EmptyState } from '@/components/shared/EmptyState'
import { Kbd } from '@/components/ui/kbd'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'
import { ContactPanel } from './components/ContactPanel'
import { ConversationList, NoConversationsYet } from './components/ConversationList'
import { ThreadView } from './components/ThreadView'
import { useConversation, useConversations, type InboxFilter } from './useInbox'

const PANEL_PREF_KEY = 'kr:inbox:contact-panel'

function readPanelPref(): boolean {
  try {
    return localStorage.getItem(PANEL_PREF_KEY) !== '0'
  } catch {
    return true
  }
}

function NoThreadSelected() {
  const { data, isPending } = useConversations({ filter: 'all', search: '' })
  const empty = !isPending && !(data?.pages[0]?.length ?? 0)
  return (
    <div className="flex h-full items-center justify-center bg-wa-wallpaper/60 p-8">
      {empty ? (
        <NoConversationsYet />
      ) : (
        <EmptyState
          variant="plain"
          size="lg"
          icon={MessagesSquare}
          title="Pick a conversation"
          description={
            <>
              Choose a chat on the left to read and reply. Replies are free-form for 24 hours after the customer’s last message;
              after that, send an approved template.
            </>
          }
        >
          <p className="relative mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Kbd>Enter</Kbd> send · <Kbd>Shift</Kbd>+<Kbd>Enter</Kbd> new line
          </p>
        </EmptyState>
      )}
    </div>
  )
}

/** Resolves the contact id for the side panel from the open conversation. */
function ConversationContactPanel({ conversationId }: { conversationId: string }) {
  const { data } = useConversation(conversationId)
  if (!data?.contact_id) return null
  return <ContactPanel contactId={data.contact_id} />
}

export default function InboxPage() {
  const { conversationId } = useParams()
  const [filter, setFilter] = useState<InboxFilter>('all')
  const [search, setSearch] = useState('')
  const isXl = useMediaQuery('(min-width: 1280px)')
  const [panelPref, setPanelPref] = useState(readPanelPref)
  const [sheetOpen, setSheetOpen] = useState(false)

  const panelOpen = isXl ? panelPref : sheetOpen
  const togglePanel = () => {
    if (isXl) {
      const next = !panelPref
      setPanelPref(next)
      try {
        localStorage.setItem(PANEL_PREF_KEY, next ? '1' : '0')
      } catch {
        /* storage unavailable */
      }
    } else setSheetOpen((o) => !o)
  }

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden">
      <aside
        className={cn(
          'min-h-0 w-full shrink-0 flex-col bg-background md:flex md:w-[320px] md:border-r lg:w-[360px]',
          conversationId ? 'hidden' : 'flex',
        )}
        aria-label="Conversation list"
      >
        <ConversationList
          activeId={conversationId}
          filter={filter}
          search={search}
          onFilterChange={setFilter}
          onSearchChange={setSearch}
        />
      </aside>

      <section className={cn('min-h-0 min-w-0 flex-1 flex-col', conversationId ? 'flex' : 'hidden md:flex')} aria-label="Conversation">
        {conversationId ? (
          <ThreadView key={conversationId} conversationId={conversationId} panelOpen={panelOpen} onTogglePanel={togglePanel} />
        ) : (
          <NoThreadSelected />
        )}
      </section>

      {conversationId && isXl && panelPref ? (
        <aside className="hidden w-[340px] shrink-0 overflow-y-auto border-l bg-background xl:block" aria-label="Contact details">
          <ConversationContactPanel conversationId={conversationId} />
        </aside>
      ) : null}

      {!isXl ? (
        <Sheet open={!!conversationId && sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 pb-safe sm:w-[380px] sm:max-w-[calc(100vw-2rem)]">
            <SheetHeader className="sr-only">
              <SheetTitle>Contact details</SheetTitle>
              <SheetDescription>Profile, tags, notes and subscription status.</SheetDescription>
            </SheetHeader>
            {conversationId ? <ConversationContactPanel conversationId={conversationId} /> : null}
          </SheetContent>
        </Sheet>
      ) : null}
    </div>
  )
}
