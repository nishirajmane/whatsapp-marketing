import { MessagesSquare } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

/**
 * Placeholder — owned by the pages agent (see docs/FRONTEND.md).
 * Route handle is `fullBleed`: render a full-height layout (`h-full`), the shell adds no padding.
 * `/inbox/:conversationId` also sets `hideMobileTabBar` (full-screen thread on phones).
 */
export default function InboxPage() {
  return (
    <div className="h-full overflow-y-auto px-4 pt-5 pb-8 sm:px-6 md:pt-6 lg:px-8">
      <PageHeader title="Inbox" description="Every WhatsApp conversation with your customers, in real time." />
      <EmptyState
        icon={MessagesSquare}
        title="Coming soon"
        description="A realtime shared inbox with WhatsApp-style threads, 24h window banner and contact panel."
        size="lg"
      />
    </div>
  )
}
