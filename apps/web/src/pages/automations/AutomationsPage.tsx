import { Workflow } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

/** Placeholder — owned by the pages agent (see docs/FRONTEND.md). */
export default function AutomationsPage() {
  return (
    <>
      <PageHeader title="Automations" description="Keyword auto-replies, welcome messages and opt-in/opt-out handling." />
      <EmptyState
        icon={Workflow}
        title="Coming soon"
        description="Keyword rules and welcome messages that reply instantly, 24/7."
        size="lg"
      />
    </>
  )
}
