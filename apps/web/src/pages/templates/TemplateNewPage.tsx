import { FilePlus2 } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'

/** Placeholder — owned by the pages agent (see docs/FRONTEND.md). */
export default function TemplateNewPage() {
  return (
    <>
      <PageHeader title="New template" description="Design a template and submit it to Meta for approval." />
      <EmptyState
        icon={FilePlus2}
        title="Coming soon"
        description="Header, body, footer and buttons editor with a live WhatsApp preview."
        size="lg"
      />
    </>
  )
}
