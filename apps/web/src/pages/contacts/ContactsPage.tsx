import { Users } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

/** Placeholder — owned by the pages agent (see docs/FRONTEND.md). */
export default function ContactsPage() {
  return (
    <>
      <PageHeader title="Contacts" description="Everyone you can reach on WhatsApp, with tags and opt-in status." />
      <EmptyState
        icon={Users}
        title="Coming soon"
        description="Searchable contact table, tags, CSV import/export and bulk actions are on the way."
        size="lg"
      />
    </>
  )
}
