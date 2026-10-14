import type { ComponentType, ReactNode, SVGProps } from 'react'
import { CalendarClock, Check, CircleAlert, Coins, FileText, Pencil, Type, Users, X } from 'lucide-react'

import { Checkbox } from '@/components/animate-ui/components/radix/checkbox'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { TagBadge } from '@/components/shared/TagBadge'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatNumber, plural } from '@/lib/format'
import type { Tag, Template } from '@/lib/types'
import { templatePlaceholders } from '@/lib/templates'
import { describeBinding } from '@/lib/variables'
import { cn } from '@/lib/utils'
import { CATEGORY_INFO, languageLabel } from '@/pages/templates/useTemplates'
import { formatInZone, zonedToUtc } from '../../campaignUtils'
import type { SampleContact } from '../../useCampaigns'
import type { StepKey, WizardState } from '../../wizard/wizardModel'
import { CampaignPreview } from './CampaignPreview'
import { TestSendCard } from './TestSendCard'

function SummaryCard({
  icon: Icon,
  title,
  step,
  onEdit,
  children,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>
  title: string
  step: StepKey
  onEdit: (s: StepKey) => void
  children: ReactNode
}) {
  return (
    <div className="min-w-0 rounded-lg border bg-background/60 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          <Icon className="size-3.5" aria-hidden /> {title}
        </p>
        <Button type="button" variant="ghost" size="xs" onClick={() => onEdit(step)} aria-label={`Edit ${title.toLowerCase()}`}>
          <Pencil /> Edit
        </Button>
      </div>
      <div className="min-w-0 text-sm">{children}</div>
    </div>
  )
}

export type ComplianceItem = { label: string; ok: boolean; detail?: string }

export function StepReview({
  state,
  template,
  tags,
  audienceCount,
  countLoading,
  timeZone,
  samples,
  previewContactId,
  onPreviewContactChange,
  onEdit,
  ensureSaved,
  checklist,
  confirmed,
  onConfirmedChange,
  workspaceName,
  planWarning,
}: {
  state: WizardState
  template: Template | null | undefined
  tags: Pick<Tag, 'id' | 'name' | 'color'>[] | undefined
  audienceCount: number | undefined
  countLoading: boolean
  timeZone: string
  samples: SampleContact[] | undefined
  previewContactId: string
  onPreviewContactChange: (id: string) => void
  onEdit: (s: StepKey) => void
  ensureSaved: () => Promise<string | null>
  checklist: ComplianceItem[]
  confirmed: boolean
  onConfirmedChange: (v: boolean) => void
  workspaceName: string
  /** Shown when the audience exceeds the trial's remaining messages (Launch is disabled by the checklist). */
  planWarning?: string | null
}) {
  const selectedTags = (tags ?? []).filter((t) => state.audience.tag_ids.includes(t.id))
  const bodyNames = template ? templatePlaceholders(template.components).body : []
  const when = state.schedule.mode === 'later' ? zonedToUtc(state.schedule.date, state.schedule.time, timeZone) : null

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]">
      <div className="flex min-w-0 flex-col gap-6">
        <section className="rounded-xl border bg-card p-5 shadow-xs sm:p-6">
          <h2 className="mb-4 text-base font-semibold tracking-tight">Review your campaign</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <SummaryCard icon={Type} title="Details" step="details" onEdit={onEdit}>
              <p className="truncate font-medium">{state.name || 'Untitled campaign'}</p>
              <p className="line-clamp-2 text-xs text-muted-foreground">{state.description || 'No description'}</p>
            </SummaryCard>
            <SummaryCard icon={FileText} title="Template" step="template" onEdit={onEdit}>
              {template ? (
                <>
                  <p className="flex items-center gap-2">
                    <span className="truncate font-mono font-medium">{template.name}</span>
                    <StatusBadge kind="template" status={template.status} size="sm" />
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {CATEGORY_INFO[template.category]?.label} · {languageLabel(template.language)}
                  </p>
                  {state.variables.body?.length ? (
                    <ul className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
                      {state.variables.body.map((b, i) => (
                        <li key={i} className="truncate">
                          <span className="font-mono">{`{{${bodyNames[i] ?? i + 1}}}`}</span> → {describeBinding(b)}
                          {b.fallback && b.source !== 'static' ? ` (or “${b.fallback}”)` : ''}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {state.variables.headerMedia?.type === 'image' && state.variables.headerMedia.url ? (
                    <div className="mt-2 flex items-center gap-2">
                      <img src={state.variables.headerMedia.url} alt="Header image" loading="lazy" className="size-12 rounded-md border object-cover" />
                      <span className="text-xs text-muted-foreground">Header image</span>
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="text-destructive">No template selected</p>
              )}
            </SummaryCard>
            <SummaryCard icon={Users} title="Audience" step="audience" onEdit={onEdit}>
              <p className="font-medium">
                {countLoading && audienceCount === undefined ? (
                  <Skeleton className="inline-block h-4 w-20 align-middle" />
                ) : (
                  <span className={cn('font-numeric', audienceCount === 0 && 'text-destructive')}>{plural(audienceCount ?? 0, 'contact')}</span>
                )}
              </p>
              <p className="text-xs text-muted-foreground">
                {state.audience.type === 'all' ? 'All contacts' : 'Contacts with any of these tags'}
                {state.audience.include_pending ? ' · includes pending opt-ins' : ' · opted-in only'}
              </p>
              {selectedTags.length ? (
                <div className="mt-2 flex flex-wrap gap-1">
                  {selectedTags.map((t) => (
                    <TagBadge key={t.id} name={t.name} color={t.color} size="sm" />
                  ))}
                </div>
              ) : null}
            </SummaryCard>
            <SummaryCard icon={CalendarClock} title="Schedule" step="schedule" onEdit={onEdit}>
              {state.schedule.mode === 'now' ? (
                <>
                  <p className="font-medium">Send immediately</p>
                  <p className="text-xs text-muted-foreground">Starts as soon as you launch.</p>
                </>
              ) : (
                <>
                  <p className="font-medium">{formatInZone(when, timeZone, false)}</p>
                  <p className="text-xs text-muted-foreground">{timeZone}</p>
                </>
              )}
            </SummaryCard>
          </div>

          <div className="mt-4 flex items-start gap-3 rounded-lg bg-highlight/10 p-3.5 text-sm">
            <Coins className="mt-0.5 size-4 shrink-0 text-highlight-foreground dark:text-highlight" aria-hidden />
            <div>
              <p className="font-medium">Estimated cost</p>
              <p className="text-xs text-muted-foreground">
                Up to <span className="font-numeric font-medium text-foreground">{formatNumber(audienceCount ?? 0)}</span>{' '}
                {(CATEGORY_INFO[template?.category ?? 'MARKETING']?.label ?? 'marketing').toLowerCase()} messages, billed by Meta per delivered message at
                each recipient’s country rate. Failed messages aren’t charged.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5 shadow-xs sm:p-6" aria-labelledby="compliance-title">
          <h2 id="compliance-title" className="mb-3 text-base font-semibold tracking-tight">
            Compliance checklist
          </h2>
          {planWarning ? (
            <div role="alert" className="mb-3 flex flex-col items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
              <p>{planWarning}</p>
              <Button asChild size="sm" variant="outline">
                <Link to="/settings?tab=plan">View plan & upgrade</Link>
              </Button>
            </div>
          ) : null}
          <ul className="space-y-2">
            {checklist.map((item) => (
              <li key={item.label} className="flex items-start gap-2.5 text-sm">
                <span
                  className={cn(
                    'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full',
                    item.ok ? 'bg-success/15 text-success' : 'bg-destructive/10 text-destructive',
                  )}
                >
                  {item.ok ? <Check className="size-3" aria-hidden /> : <X className="size-3" aria-hidden />}
                  <span className="sr-only">{item.ok ? 'Passed:' : 'Needs attention:'}</span>
                </span>
                <span>
                  {item.label}
                  {item.detail ? <span className="block text-xs text-muted-foreground">{item.detail}</span> : null}
                </span>
              </li>
            ))}
          </ul>
          <label
            htmlFor="optin-confirm"
            className={cn(
              'mt-4 flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors',
              confirmed ? 'border-primary/40 bg-muted' : 'border-dashed hover:bg-accent/40',
            )}
          >
            <Checkbox id="optin-confirm" checked={confirmed} onCheckedChange={(v) => onConfirmedChange(v === true)} className="mt-0.5" />
            <span className="text-sm">
              <span className="font-medium">I confirm these contacts opted in</span>
              <span className="block text-xs text-muted-foreground">
                Every recipient agreed to receive WhatsApp messages from {workspaceName}, and this message matches what they signed up for.
              </span>
            </span>
          </label>
          {!confirmed ? (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <CircleAlert className="size-3.5" aria-hidden /> Required before launch.
            </p>
          ) : null}
        </section>
      </div>

      <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
        {template ? (
          <div className="rounded-xl border bg-card p-4 shadow-xs">
            <CampaignPreview
              template={template}
              mapping={state.variables}
              contactId={previewContactId}
              onContactChange={onPreviewContactChange}
              samples={samples}
            />
          </div>
        ) : null}
        <TestSendCard
          ensureSaved={ensureSaved}
          disabledReason={!template ? 'Choose a template first.' : template.status !== 'APPROVED' ? 'The template must be approved.' : null}
        />
      </aside>
    </div>
  )
}
