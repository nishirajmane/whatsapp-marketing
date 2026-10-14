import { Link } from 'react-router'
import { AlertTriangle, Check, Loader2, ShieldCheck, Tags, Users } from 'lucide-react'

import { RadioGroup, RadioGroupItem } from '@/components/animate-ui/components/radix/radio-group'
import { Switch } from '@/components/animate-ui/components/radix/switch'
import { AnimatedNumber } from '@/components/shared/AnimatedNumber'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { tagColor } from '@/lib/constants'
import type { Audience, Tag } from '@/lib/types'
import { cn } from '@/lib/utils'

import { useBatchPreview } from '../../useCampaigns'

export function StepAudience({
  audience,
  onChange,
  tags,
  tagsLoading,
  count,
  countLoading,
  countError,
  showErrors,
}: {
  audience: Audience
  onChange: (a: Audience) => void
  tags: Pick<Tag, 'id' | 'name' | 'color'>[] | undefined
  tagsLoading: boolean
  count: number | undefined
  countLoading: boolean
  countError: boolean
  showErrors: boolean
}) {
  const toggleTag = (id: string) => {
    const has = audience.tag_ids.includes(id)
    onChange({ ...audience, tag_ids: has ? audience.tag_ids.filter((t) => t !== id) : [...audience.tag_ids, id] })
  }
  const noTagSelected = audience.type === 'tags' && audience.tag_ids.length === 0
  const batch = useBatchPreview(audience)

  const OPTIONS = [
    { value: 'all', title: 'All contacts', description: 'Everyone who opted in to WhatsApp messages.', icon: Users },
    { value: 'tags', title: 'Contacts with tags', description: 'Only contacts with any of the selected tags.', icon: Tags },
  ] as const

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(260px,320px)]">
      <section className="flex min-w-0 flex-col gap-5 rounded-xl border bg-card p-5 shadow-xs sm:p-6">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold tracking-tight">Who should receive this?</h2>
          <p className="text-sm text-muted-foreground">The audience is locked in when you launch.</p>
        </div>

        <RadioGroup
          value={audience.type}
          onValueChange={(v) => onChange({ ...audience, type: v as Audience['type'] })}
          className="grid gap-2 sm:grid-cols-2"
          aria-label="Audience"
        >
          {OPTIONS.map((o) => {
            const active = audience.type === o.value
            return (
              <label
                key={o.value}
                htmlFor={`aud-${o.value}`}
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50',
                  active ? 'border-primary/50 bg-muted' : 'hover:bg-accent/50',
                )}
              >
                <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', active ? 'bg-muted text-primary-ink' : 'bg-muted text-muted-foreground')}>
                  <o.icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{o.title}</span>
                  <span className="block text-xs text-muted-foreground">{o.description}</span>
                </span>
                <RadioGroupItem id={`aud-${o.value}`} value={o.value} className="mt-0.5" />
              </label>
            )
          })}
        </RadioGroup>

        {audience.type === 'tags' ? (
          <div>
            <p id="tag-picker-label" className="mb-2 text-sm font-medium">
              Tags <span className="font-normal text-muted-foreground">· any match</span>
            </p>
            {tagsLoading ? (
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} className="h-9 w-24 rounded-full" />
                ))}
              </div>
            ) : !tags?.length ? (
              <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                You don’t have any tags yet.{' '}
                <Link to="/contacts" className="font-medium text-primary-ink underline-offset-4 hover:underline">
                  Tag contacts
                </Link>{' '}
                to target segments.
              </p>
            ) : (
              <div role="group" aria-labelledby="tag-picker-label" className="flex flex-wrap gap-2">
                {tags.map((t) => {
                  const on = audience.tag_ids.includes(t.id)
                  const c = tagColor(t.color)
                  return (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleTag(t.id)}
                      className={cn(
                        'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                        on ? cn('border-transparent ring-1 ring-inset', c.badge) : 'bg-background hover:bg-accent/60',
                      )}
                    >
                      {on ? <Check className="size-3.5" aria-hidden /> : <span className={cn('size-2 rounded-full', c.dot)} aria-hidden />}
                      {t.name}
                    </button>
                  )
                })}
              </div>
            )}
            {showErrors && noTagSelected ? <p className="mt-2 text-sm text-destructive">Select at least one tag.</p> : null}
          </div>
        ) : null}

        <div className="rounded-lg border p-3.5">
          <label className="flex cursor-pointer items-start gap-3">
            <Switch
              checked={audience.include_pending}
              onCheckedChange={(v: boolean) => onChange({ ...audience, include_pending: v })}
              className="mt-0.5"
              aria-label="Include contacts with pending opt-in"
            />
            <span className="text-sm">
              <span className="font-medium">Include contacts with pending opt-in</span>
              <span className="block text-xs text-muted-foreground">Off by default. Only enable if you collected consent outside this app.</span>
            </span>
          </label>
          {audience.include_pending ? (
            <Alert className="mt-3 border-warning/30 bg-warning/6">
              <AlertTriangle className="text-warning" />
              <AlertTitle>Make sure you have consent</AlertTitle>
              <AlertDescription>
                Meta’s Business Messaging Policy requires opt-in before you message someone. Messaging people who didn’t agree leads to blocks, a lower
                quality rating and messaging limits.
              </AlertDescription>
            </Alert>
          ) : null}
        </div>

        <div className="rounded-lg border p-3.5">
          <label className="flex cursor-pointer items-start gap-3">
            <Switch
              checked={audience.exclude_messaged}
              onCheckedChange={(v: boolean) => onChange({ ...audience, exclude_messaged: v })}
              className="mt-0.5"
              aria-label="Skip contacts already messaged"
            />
            <span className="text-sm">
              <span className="font-medium">Skip contacts already messaged</span>
              <span className="block text-xs text-muted-foreground">
                Recommended. Anyone who already got a campaign message is left out, so each contact is only messaged once.
              </span>
            </span>
          </label>
          {batch.data ? (
            <p className="mt-3 rounded-md bg-muted px-3 py-2 text-sm" aria-live="polite">
              <span className="font-medium">{batch.data.eligible.toLocaleString()}</span> eligible now
              {batch.data.days ? (
                <>
                  {' '}· at {batch.data.daily_cap}/day that takes about <span className="font-medium">{batch.data.days}</span>{' '}
                  {batch.data.days === 1 ? 'day' : 'days'}
                </>
              ) : null}
            </p>
          ) : null}
        </div>
      </section>

      <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start" aria-live="polite">
        <div className="relative overflow-hidden rounded-xl border bg-card p-5 shadow-xs">
          <div aria-hidden className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-muted blur-2xl" />
          <p className="relative flex items-center gap-2 text-sm font-medium text-muted-foreground">
            Estimated recipients {countLoading ? <Loader2 className="size-3.5 animate-spin" aria-label="Updating" /> : null}
          </p>
          <div className={cn('relative mt-1 text-4xl font-semibold tracking-tight', count === 0 && 'text-destructive')}>
            {countError ? '—' : count === undefined ? <Skeleton className="h-10 w-24" /> : <AnimatedNumber value={count} format="integer" />}
          </div>
          <p className="relative mt-1 text-sm text-muted-foreground">
            {countError ? 'Couldn’t count the audience.' : count === 0 ? 'No eligible contacts match.' : 'contacts will receive this campaign'}
          </p>
          <p className="relative mt-4 flex items-start gap-2 rounded-lg bg-muted/60 p-2.5 text-xs text-muted-foreground">
            <ShieldCheck className="mt-px size-3.5 shrink-0 text-success" aria-hidden />
            Opted-out contacts are always excluded, even if they match.
          </p>
        </div>
      </aside>
    </div>
  )
}
