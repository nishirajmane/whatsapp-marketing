import { Link } from 'react-router'
import { Clock, Copy, Hand, Pencil, PauseCircle, CheckCircle2, Tag as TagIcon, Trash2, MessageSquareText } from 'lucide-react'

import { Switch } from '@/components/animate-ui/components/radix/switch'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/lib/format'
import type { T } from '@/lib/i18n/automations'
import type { Automation } from '@/lib/types'
import { cn } from '@/lib/utils'

type Props = {
  automation: Automation
  t: T
  tagName: (id: string) => string | undefined
  onCopy: () => void
  onDelete: () => void
  onToggle: (active: boolean) => void
  toggling?: boolean
}

export function AutomationCard({ automation: a, t, tagName, onCopy, onDelete, onToggle, toggling }: Props) {
  const TriggerIcon = a.trigger_type === 'welcome' ? Hand : a.trigger_type === 'tag_added' ? TagIcon : MessageSquareText
  const startText =
    a.trigger_type === 'welcome'
      ? t('startWelcome')
      : a.trigger_type === 'tag_added'
        ? t('startTag', { tag: tagName(a.trigger_tag_id ?? '') ?? '…' })
        : t('startKeyword', { words: a.keywords.slice(0, 3).join(' / ') || '…' })
  const steps = a.steps?.length ?? 0

  return (
    <article className={cn('flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-xs md:p-5', !a.is_active && 'bg-card/70')}>
      <div className="flex items-start gap-3">
        <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-xl', a.is_active ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground')}>
          <TriggerIcon className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold break-words">{a.name}</h2>
          <p className="text-[17px] leading-snug">
            <span className="text-muted-foreground">{t('when')}: </span>
            {startText}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-muted-foreground">
        <span>{t('stepsCount', { n: steps })}</span>
        <span>{t('ranTimes', { n: a.run_count })}</span>
        <span className="inline-flex items-center gap-1">
          <Clock className="size-4" aria-hidden />
          {a.last_run_at ? t('lastRun', { when: formatDateTime(a.last_run_at) }) : t('neverRun')}
        </span>
      </div>

      <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-lg border px-3">
        <span className="flex items-center gap-2 text-lg font-semibold">
          {a.is_active ? <CheckCircle2 className="size-5 text-success" aria-hidden /> : <PauseCircle className="size-5 text-muted-foreground" aria-hidden />}
          {a.is_active ? t('activeOn') : t('activeOff')}
        </span>
        <Switch checked={a.is_active} disabled={toggling} onCheckedChange={onToggle} aria-label={`${a.name}: ${a.is_active ? t('activeOn') : t('activeOff')}`} />
      </label>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Button asChild variant="default" className="min-h-12 text-base">
          <Link to={`/automations/${a.id}`}>
            <Pencil aria-hidden /> {t('edit')}
          </Link>
        </Button>
        <Button type="button" variant="outline" className="min-h-12 text-base" onClick={onCopy}>
          <Copy aria-hidden /> {t('copy')}
        </Button>
        <Button type="button" variant="outline" className="min-h-12 text-base text-destructive hover:text-destructive" onClick={onDelete}>
          <Trash2 aria-hidden /> {t('del')}
        </Button>
      </div>
    </article>
  )
}
