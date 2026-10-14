import { useCallback, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { AlertTriangle, SearchX } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useWorkspace } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { CampaignWizard } from './components/wizard/CampaignWizard'
import { useCampaign } from './useCampaigns'
import { initialState, stateFromCampaign } from './wizard/wizardModel'

function WizardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading campaign">
      <div className="space-y-2 pb-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-64" />
      </div>
      <Skeleton className="h-16 w-full rounded-xl" />
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  )
}

/** /campaigns/new (draft id kept in `?draft=`) and /campaigns/:id/edit. */
export default function CampaignNewPage() {
  const { id: routeId } = useParams()
  const [params] = useSearchParams()
  const { workspace } = useWorkspace()
  const timeZone = workspace?.timezone || 'UTC'
  const mode = routeId ? 'edit' : 'new'
  const draftId = routeId ?? params.get('draft')

  // Drafts created in this session are already in the wizard's state — don't reload/remount.
  const [createdHere, setCreatedHere] = useState<ReadonlySet<string>>(() => new Set())
  const onCreated = useCallback((id: string) => setCreatedHere((prev) => new Set(prev).add(id)), [])
  const needsLoad = !!draftId && !createdHere.has(draftId)
  const campaign = useCampaign(draftId, { enabled: needsLoad })

  // Initial template from ?templateId= (from the Templates page) — captured once.
  const [preselect] = useState(() => params.get('templateId'))

  if (needsLoad) {
    if (campaign.isPending) return <WizardSkeleton />
    if (campaign.isError)
      return (
        <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
          <AlertTriangle />
          <AlertTitle>Couldn’t load this campaign</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            {getErrorMessage(campaign.error)}
            <Button size="sm" variant="outline" onClick={() => void campaign.refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )
    if (!campaign.data)
      return (
        <EmptyState
          icon={SearchX}
          size="lg"
          title="Campaign not found"
          description="It may have been deleted, or it belongs to another workspace."
          action={
            <Button asChild>
              <Link to="/campaigns">Back to campaigns</Link>
            </Button>
          }
        />
      )
    if (campaign.data.status !== 'draft') return <Navigate to={`/campaigns/${campaign.data.id}`} replace />
    return (
      <CampaignWizard
        key={campaign.data.id}
        initial={stateFromCampaign(campaign.data, timeZone)}
        initialId={campaign.data.id}
        mode={mode}
        onCreated={onCreated}
      />
    )
  }

  return <CampaignWizard key="new" initial={initialState(timeZone, preselect)} initialId={null} mode={mode} onCreated={onCreated} />
}
