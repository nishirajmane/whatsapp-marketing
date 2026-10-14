import { ChartNoAxesColumn } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

/** Placeholder — owned by the pages agent (see docs/FRONTEND.md). */
export default function CampaignDetailPage() {
  return (
    <>
      <PageHeader title="Campaign" description="Realtime funnel and recipients for this campaign." />
      <EmptyState
        icon={ChartNoAxesColumn}
        title="Coming soon"
        description="Live funnel (queued → sent → delivered → read → replied) and the recipients table."
        size="lg"
      />
    </>
  )
}
