import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowLeft, Ban, CopyPlus, FileText, Languages, Pause, SearchX, Tags, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { TagBadge } from '@/components/shared/TagBadge'
import { WhatsAppPreview } from '@/components/shared/WhatsAppPreview'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useRealtime } from '@/hooks/useRealtime'
import { useWorkspace, useWorkspaceId } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { formatNumber } from '@/lib/format'
import { qk } from '@/lib/queryKeys'
import type { Campaign, TemplateComponent } from '@/lib/types'
import { templatePlaceholders } from '@/lib/templates'
import { describeBinding, resolveVariables, SAMPLE_CONTACT } from '@/lib/variables'
import { CATEGORY_INFO, languageLabel, useTemplates } from '@/pages/templates/useTemplates'
import { campaignErrorMessage, formatInZone } from './campaignUtils'
import { CampaignFunnel } from './components/detail/CampaignFunnel'
import { CampaignTimeline } from './components/detail/CampaignTimeline'
import { PauseResumeButton } from './components/PauseResumeButton'
import { RecipientsTable } from './components/detail/RecipientsTable'
import { useCampaign, useCancelCampaign, useDeleteCampaign, useDuplicateCampaign, useTagOptions } from './useCampaigns'
import { isHttpsUrl } from './wizard/wizardModel'

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading campaign">
      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-4 w-56" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-96 rounded-xl lg:col-span-2" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    </div>
  )
}

function MessageCard({ campaign }: { campaign: Campaign }) {
  const { whatsapp } = useWorkspace()
  const templates = useTemplates()
  const tags = useTagOptions()
  const live = templates.data?.find((t) => t.id === campaign.template_id)
  const snap = campaign.template_snapshot
  const components: TemplateComponent[] | undefined = snap?.components ?? live?.components
  const name = snap?.name ?? live?.name
  const category = snap?.category ?? live?.category
  const language = snap?.language ?? live?.language
  const resolved = resolveVariables(campaign.variables, SAMPLE_CONTACT, { prettyPhone: true })
  const bodyNames = components ? templatePlaceholders(components).body : []
  const audienceTags = (tags.data ?? []).filter((t) => campaign.audience.tag_ids.includes(t.id))

  return (
    <section className="rounded-xl border bg-card p-5 shadow-xs" aria-labelledby="message-title">
      <h2 id="message-title" className="mb-1 text-base font-semibold tracking-tight">
        Message
      </h2>
      {name ? (
        <p className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 font-mono text-foreground">
            <FileText className="size-3.5" aria-hidden /> {name}
          </span>
          {resolved.headerMedia?.type === 'image' && isHttpsUrl(resolved.headerMedia.url) ? (
            <img src={resolved.headerMedia.url} alt="" loading="lazy" className="size-5 rounded border object-cover" title="Header image" />
          ) : null}
          {category ? <span>· {CATEGORY_INFO[category]?.label ?? category}</span> : null}
          {language ? (
            <span className="inline-flex items-center gap-1">
              · <Languages className="size-3" aria-hidden /> {languageLabel(language)}
            </span>
          ) : null}
        </p>
      ) : (
        <p className="mb-4 text-sm text-muted-foreground">Template no longer available.</p>
      )}
      {components ? (
        <div className="rounded-2xl bg-muted/40 p-3">
          <WhatsAppPreview
            components={components}
            bodyValues={resolved.body}
            headerValues={resolved.header}
            headerMediaUrl={isHttpsUrl(resolved.headerMedia?.url) ? resolved.headerMedia!.url : null}
            documentName={resolved.headerMedia?.filename}
            businessName={whatsapp.account?.verified_name}
            useExamples={false}
            frame={false}
          />
          <p className="mt-2 text-center text-[11px] text-muted-foreground">Previewed for a sample contact ({SAMPLE_CONTACT.name})</p>
        </div>
      ) : templates.isPending ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : null}

      {campaign.variables.body?.length ? (
        <dl className="mt-4 space-y-1.5 text-xs">
          {campaign.variables.body.map((b, i) => (
            <div key={i} className="flex items-baseline justify-between gap-3">
              <dt className="font-mono text-muted-foreground">{`{{${bodyNames[i] ?? i + 1}}}`}</dt>
              <dd className="truncate text-right">
                {describeBinding(b)}
                {b.fallback && b.source !== 'static' ? <span className="text-muted-foreground"> · or “{b.fallback}”</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className="mt-4 border-t pt-4">
        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {campaign.audience.type === 'tags' ? <Tags className="size-3.5" aria-hidden /> : <Users className="size-3.5" aria-hidden />} Audience
        </p>
        <p className="text-sm">
          {campaign.audience.type === 'all' ? 'All contacts' : 'Contacts with any of these tags'}
          <span className="text-muted-foreground">{campaign.audience.include_pending ? ' · incl. pending opt-ins' : ' · opted-in only'}</span>
        </p>
        {audienceTags.length ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {audienceTags.map((t) => (
              <TagBadge key={t.id} name={t.name} color={t.color} size="sm" />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}

export default function CampaignDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const ws = useWorkspaceId()
  const { workspace } = useWorkspace()
  const timeZone = workspace?.timezone || 'UTC'
  const queryClient = useQueryClient()
  const q = useCampaign(id)
  const cancel = useCancelCampaign()
  const duplicate = useDuplicateCampaign()
  const remove = useDeleteCampaign()
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useRealtime<Campaign>('campaigns', id ? `id=eq.${id}` : null, (payload) => {
    if (payload.eventType === 'UPDATE' && payload.new && 'id' in payload.new) {
      const row = payload.new as Campaign
      queryClient.setQueryData<Campaign | null>(qk.campaign(ws, id), (old) => (old ? { ...old, ...row, audience: old.audience, variables: old.variables, template_snapshot: row.template_snapshot ?? old.template_snapshot } : old))
      if (row.status !== 'sending') void queryClient.invalidateQueries({ queryKey: qk.campaignRecipients(ws, id) })
    } else if (payload.eventType === 'DELETE') {
      void queryClient.invalidateQueries({ queryKey: qk.campaign(ws, id) })
    }
  })

  if (q.isPending) return <DetailSkeleton />
  if (q.isError)
    return (
      <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
        <AlertTriangle />
        <AlertTitle>Couldn’t load this campaign</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-2">
          {getErrorMessage(q.error)}
          <Button size="sm" variant="outline" onClick={() => void q.refetch()}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    )
  const c = q.data
  if (!c)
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
  if (c.status === 'draft') return <Navigate to={`/campaigns/${c.id}/edit`} replace />

  const canCancel = c.status === 'scheduled' || c.status === 'sending' || c.status === 'paused'
  const subtitle =
    c.status === 'scheduled'
      ? `Scheduled for ${formatInZone(c.scheduled_at, timeZone)}`
      : c.status === 'sending'
        ? `Sending to ${formatNumber(c.total_recipients)} recipients`
        : c.status === 'paused'
          ? `Paused with ${formatNumber(c.total_recipients)} recipients`
          : c.description || `${formatNumber(c.total_recipients)} recipients`

  const runDuplicate = () =>
    toast.promise(duplicate.mutateAsync(c), {
      loading: 'Duplicating…',
      success: (copy) => {
        navigate(`/campaigns/${copy.id}/edit`)
        return 'Draft copy created'
      },
      error: (err) => getErrorMessage(err),
    })

  return (
    <>
      <PageHeader
        eyebrow={
          <Link to="/campaigns" className="inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            <ArrowLeft className="size-3.5" aria-hidden /> Campaigns
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="min-w-0 break-words">{c.name}</span>
            <StatusBadge kind="campaign" status={c.status} />
          </span>
        }
        description={subtitle}
        actions={
          <>
            <PauseResumeButton campaign={c} />
            {canCancel ? (
              <Button variant="destructive" onClick={() => setConfirmCancel(true)}>
                <Ban /> Cancel
              </Button>
            ) : null}
            <Button variant="outline" onClick={runDuplicate} disabled={duplicate.isPending}>
              <CopyPlus /> Duplicate
            </Button>
            {c.status !== 'sending' ? (
              <Button variant="ghost" size="icon" onClick={() => setConfirmDelete(true)} aria-label="Delete campaign" className="max-sm:flex-none">
                <Trash2 />
              </Button>
            ) : null}
          </>
        }
      />

      <div className="flex flex-col gap-6">
        {c.status === 'paused' ? (
          <Alert className="border-warning/40 bg-warning/5">
            <Pause />
            <AlertTitle>Paused</AlertTitle>
            <AlertDescription>Paused — sending resumes when you resume.</AlertDescription>
          </Alert>
        ) : null}

        {c.status === 'failed' ? (
          <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
            <AlertTriangle />
            <AlertTitle>This campaign failed</AlertTitle>
            <AlertDescription>Check the recipients’ errors below. Duplicate it to try again after fixing the cause.</AlertDescription>
          </Alert>
        ) : null}

        <CampaignFunnel campaign={c} />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            <RecipientsTable campaign={c} />
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            <CampaignTimeline campaign={c} timeZone={timeZone} />
            <MessageCard campaign={c} />
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={c.status === 'scheduled' ? 'Cancel this scheduled campaign?' : 'Stop sending this campaign?'}
        description={
          c.status === 'scheduled'
            ? 'Nothing will be sent. You can duplicate it later to schedule again.'
            : `Queued messages won’t be sent. ${formatNumber(c.sent_count)} message(s) already sent can’t be recalled.`
        }
        confirmLabel={c.status === 'scheduled' ? 'Cancel campaign' : 'Stop sending'}
        cancelLabel="Keep it"
        onConfirm={async () => {
          try {
            await cancel.mutateAsync(c.id)
            toast.success('Campaign cancelled')
          } catch (err) {
            const m = campaignErrorMessage(err)
            throw new Error(`${m.title}: ${m.description}`)
          }
        }}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete “${c.name}”?`}
        description="The campaign, its recipients and delivery stats are removed permanently. Messages already sent stay in the inbox."
        confirmLabel="Delete campaign"
        onConfirm={async () => {
          await remove.mutateAsync(c.id)
          toast.success('Campaign deleted')
          navigate('/campaigns', { replace: true })
        }}
      />
    </>
  )
}
