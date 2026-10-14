import { LayoutDashboard } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

/** Placeholder — owned by the pages agent (see docs/FRONTEND.md). */
export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="Your WhatsApp marketing at a glance — contacts, delivery, reads and replies." />
      <EmptyState
        icon={LayoutDashboard}
        title="Coming soon"
        description="KPIs, a 14/30-day activity chart, recent campaigns and a setup checklist land here."
        size="lg"
      />
    </>
  )
}
