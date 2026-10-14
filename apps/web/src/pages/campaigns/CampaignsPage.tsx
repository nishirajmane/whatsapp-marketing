import { Send } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

/** Placeholder — owned by the pages agent (see docs/FRONTEND.md). */
export default function CampaignsPage() {
  return (
    <>
      <PageHeader title="Campaigns" description="Broadcast approved templates to your audience and track every delivery." />
      <EmptyState
        icon={Send}
        title="Coming soon"
        description="Campaign list with progress, delivery and read rates."
        size="lg"
      />
    </>
  )
}
