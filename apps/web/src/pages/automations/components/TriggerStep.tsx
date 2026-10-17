import { Controller, useWatch } from 'react-hook-form'
import { Hand, MessageSquareText, Tag as TagIcon } from 'lucide-react'
import { Link } from 'react-router'

import { ChipInput } from '@/components/shared/ChipInput'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { errorText, keywordTransform, MATCH_KEYS, summarize } from '../automationForm'
import type { AutomationMatchType, AutomationTrigger } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Card, Help, Title } from './Bits'
import type { BuilderCtx } from './ctx'

const TRIGGERS: { value: AutomationTrigger; icon: typeof Hand; title: 'trWelcomeTitle' | 'trKeywordTitle' | 'trTagTitle'; desc: 'trWelcomeDesc' | 'trKeywordDesc' | 'trTagDesc'; ex: 'trWelcomeEx' | 'trKeywordEx' | 'trTagEx' }[] = [
  { value: 'welcome', icon: Hand, title: 'trWelcomeTitle', desc: 'trWelcomeDesc', ex: 'trWelcomeEx' },
  { value: 'keyword', icon: MessageSquareText, title: 'trKeywordTitle', desc: 'trKeywordDesc', ex: 'trKeywordEx' },
  { value: 'tag_added', icon: TagIcon, title: 'trTagTitle', desc: 'trTagDesc', ex: 'trTagEx' },
]

const MATCHES: AutomationMatchType[] = ['exact', 'contains', 'starts_with']

export function TriggerStep({ t, form, tags, tagName }: BuilderCtx) {
  const { control, register, formState } = form
  const [triggerType, keywords, matchType, tagId, steps] = useWatch({
    control,
    name: ['trigger_type', 'keywords', 'match_type', 'trigger_tag_id', 'steps'],
  })
  const err = formState.errors

  return (
    <div className="space-y-5">
      <Card>
        <div className="space-y-2">
          <Title htmlFor="flow-name" t={t}>
            {t('flowName')}
          </Title>
          <Input
            id="flow-name"
            placeholder={t('flowNamePh')}
            aria-invalid={!!err.name}
            className="h-12 text-lg"
            {...register('name')}
          />
          {err.name ? <p className="text-[15px] font-medium text-destructive">{errorText(t, err.name?.message)}</p> : <Help>{t('flowNameHelp')}</Help>}
        </div>
      </Card>

      <section aria-labelledby="when-title" className="space-y-3">
        <div>
          <h2 id="when-title" className="text-xl font-semibold">
            {t('whenTitle')}
          </h2>
          <Help>{t('whenSub')}</Help>
        </div>
        <Controller
          control={control}
          name="trigger_type"
          render={({ field }) => (
            <div role="radiogroup" aria-label={t('whenTitle')} className="grid gap-3">
              {TRIGGERS.map((o) => {
                const on = field.value === o.value
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => field.onChange(o.value)}
                    className={cn(
                      'flex min-h-24 items-center gap-4 rounded-xl border-2 p-4 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                      on ? 'border-primary bg-primary/10' : 'border-border bg-card hover:bg-accent/40',
                    )}
                  >
                    <span className={cn('flex size-14 shrink-0 items-center justify-center rounded-xl', on ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground')}>
                      <o.icon className="size-7" aria-hidden />
                    </span>
                    <span className="min-w-0 space-y-0.5">
                      <span className="block text-lg font-semibold">{t(o.title)}</span>
                      <span className="block text-[17px] leading-snug">{t(o.desc)}</span>
                      <span className="block text-[15px] text-muted-foreground">{t(o.ex)}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        />
        {err.trigger_type ? <p className="text-[15px] font-medium text-destructive">{errorText(t, err.trigger_type?.message)}</p> : null}
      </section>

      {triggerType === 'keyword' ? (
        <Card>
          <div className="space-y-2">
            <Title htmlFor="keywords" t={t}>
              {t('keywords')}
            </Title>
            <Controller
              control={control}
              name="keywords"
              render={({ field }) => (
                <ChipInput
                  id="keywords"
                  value={field.value}
                  onChange={field.onChange}
                  transform={keywordTransform}
                  placeholder="PRICE, ORDER…"
                  aria-invalid={!!err.keywords}
                  max={30}
                />
              )}
            />
            {err.keywords ? (
              <p className="text-[15px] font-medium text-destructive">{errorText(t, err.keywords?.message)}</p>
            ) : (
              <Help>{t('keywordsHelp')}</Help>
            )}
          </div>
          <div className="space-y-2">
            <p id="match-label" className="text-lg font-semibold">
              {t('matchLabel')}
            </p>
            <Controller
              control={control}
              name="match_type"
              render={({ field }) => (
                <div role="radiogroup" aria-labelledby="match-label" className="grid gap-2">
                  {MATCHES.map((m) => {
                    const on = field.value === m
                    return (
                      <button
                        key={m}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => field.onChange(m)}
                        className={cn(
                          'flex min-h-12 items-start gap-3 rounded-xl border-2 p-3 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                          on ? 'border-primary bg-primary/10' : 'border-border hover:bg-accent/40',
                        )}
                      >
                        <span className={cn('mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-primary' : 'border-muted-foreground')}>
                          {on ? <span className="size-2.5 rounded-full bg-primary" /> : null}
                        </span>
                        <span className="space-y-0.5">
                          <span className="block text-lg font-medium">{t(MATCH_KEYS[m].label)}</span>
                          <span className="block text-[15px] text-muted-foreground">{t(MATCH_KEYS[m].help)}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            />
          </div>
        </Card>
      ) : null}

      {triggerType === 'tag_added' ? (
        <Card>
          <Title t={t}>
            {t('tagLabel')}
          </Title>
          {tags.length ? (
            <Controller
              control={control}
              name="trigger_tag_id"
              render={({ field }) => (
                <Select value={field.value ?? undefined} onValueChange={field.onChange}>
                  <SelectTrigger className="h-12 w-full text-lg" aria-invalid={!!err.trigger_tag_id} aria-label={t('tagLabel')}>
                    <SelectValue placeholder={t('tagPlaceholder')} />
                  </SelectTrigger>
                  <SelectContent>
                    {tags.map((tg) => (
                      <SelectItem key={tg.id} value={tg.id} className="text-base">
                        {tg.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          ) : (
            <Help>
              {t('tagEmpty')}{' '}
              <Link to="/contacts" className="font-semibold text-primary-ink underline">
                Contacts
              </Link>
            </Help>
          )}
          {err.trigger_tag_id ? <p className="text-[15px] font-medium text-destructive">{errorText(t, err.trigger_tag_id?.message)}</p> : null}
          {tagId ? <Help>{tagName(tagId)}</Help> : null}
        </Card>
      ) : null}

      <p className="rounded-xl bg-muted px-4 py-3 text-[17px] leading-relaxed" aria-live="polite">
        <span className="font-semibold">{t('summaryLabel')}: </span>
        {summarize(t, { trigger_type: triggerType, keywords, match_type: matchType, trigger_tag_id: tagId, steps }, tagName)}
      </p>
    </div>
  )
}
