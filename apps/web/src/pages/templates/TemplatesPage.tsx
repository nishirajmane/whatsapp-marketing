import { FileText } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

/** Placeholder — owned by the pages agent (see docs/FRONTEND.md). */
export default function TemplatesPage() {
  return (
    <>
      <PageHeader title="Templates" description="WhatsApp message templates approved by Meta." />
      <EmptyState
        icon={FileText}
        title="Coming soon"
        description="Template gallery with phone previews, status badges and one-click sync from Meta."
        size="lg"
      />
    </>
  )
}
