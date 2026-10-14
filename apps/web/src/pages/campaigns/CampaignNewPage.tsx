import { Rocket } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

/** Placeholder — owned by the pages agent (see docs/FRONTEND.md). */
export default function CampaignNewPage() {
  return (
    <>
      <PageHeader title="New campaign" description="Pick a template, map variables, choose your audience and schedule." />
      <EmptyState
        icon={Rocket}
        title="Coming soon"
        description="The step-by-step campaign wizard with live preview and audience count."
        size="lg"
      />
    </>
  )
}
