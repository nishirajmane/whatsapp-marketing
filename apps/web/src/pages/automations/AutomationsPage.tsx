import { useState } from 'react'
import { useNavigate } from 'react-router'
import { AlertTriangle, ArrowRight, Plus, RotateCcw, ShieldCheck, Workflow } from 'lucide-react'

import { ConnectionGate } from '@/components/shared/ConnectionGate'
import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useTags } from '@/hooks/useTags'
import { getErrorMessage } from '@/lib/api'
import { HINDI_FONT_STYLE, useAutoLang } from '@/lib/i18n/automations'
import type { Automation } from '@/lib/types'
import { LangSwitch, Card, Help, WindowNote } from './components/Bits'
import { AutomationCard } from './components/AutomationCard'
import { STARTERS } from './automationForm'
import { useAutomationMutations, useAutomations } from './useAutomations'

function ListSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2" aria-hidden>
      {[0, 1].map((i) => (
        <div key={i} className="space-y-3 rounded-xl border bg-card p-5">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-12 w-full rounded-lg" />
          <Skeleton className="h-12 w-full rounded-lg" />
        </div>
      ))}
    </div>
  )
}

export default function AutomationsPage() {
  const navigate = useNavigate()
  const { lang, setLang, t } = useAutoLang()
  const query = useAutomations()
  const tagsQuery = useTags()
  const tagName = (id: string) => tagsQuery.tags.find((x) => x.id === id)?.name
  const { toggle, remove, duplicate } = useAutomationMutations()
  const [deleting, setDeleting] = useState<Automation | null>(null)

  const list = query.data ?? []
  const openBuilder = (starter?: string) => navigate(starter ? `/automations/new?starter=${starter}` : '/automations/new')

  let content
  if (query.isPending) content = <ListSkeleton />
  else if (query.isError) {
    content = (
      <EmptyState
        icon={AlertTriangle}
        title={t('loadFail')}
        description={getErrorMessage(query.error)}
        action={
          <Button variant="outline" className="min-h-12 text-base" onClick={() => void query.refetch()}>
            <RotateCcw aria-hidden /> {t('retry')}
          </Button>
        }
      />
    )
  } else if (!list.length) {
    content = (
      <EmptyState icon={Workflow} size="md" title={t('emptyTitle')} description={t('emptyDesc')}>
        <div className="relative mt-4 grid w-full max-w-xl gap-3 text-left">
          {STARTERS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => openBuilder(s.id)}
              className="flex min-h-24 flex-col gap-2 rounded-xl border-2 bg-background p-4 text-left shadow-xs transition-colors hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <span className="text-lg font-semibold">{t(s.titleKey)}</span>
              <span className="text-[17px] leading-snug text-muted-foreground">{t(s.descKey)}</span>
              <span className="mt-1 inline-flex items-center gap-1.5 text-base font-semibold text-primary-ink">
                {t('useFlow')} <ArrowRight className="size-4" aria-hidden />
              </span>
            </button>
          ))}
        </div>
        <Button variant="outline" className="relative mt-2 min-h-12 text-base" onClick={() => openBuilder()}>
          <Plus aria-hidden /> {t('scratch')}
        </Button>
      </EmptyState>
    )
  } else {
    content = (
      <div className="grid gap-4 md:grid-cols-2">
        {list.map((a) => (
          <AutomationCard
            key={a.id}
            automation={a}
            t={t}
            tagName={tagName}
            onCopy={() => duplicate.mutate(a)}
            onDelete={() => setDeleting(a)}
            onToggle={(is_active) => toggle.mutate({ id: a.id, is_active })}
            toggling={toggle.isPending && toggle.variables?.id === a.id}
          />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-5" style={lang === 'hi' ? HINDI_FONT_STYLE : undefined}>
      <PageHeader
        title={t('pageTitle')}
        description={t('pageSub')}
        actions={
          <>
            <LangSwitch lang={lang} setLang={setLang} t={t} />
            <Button className="min-h-12 text-base" onClick={() => openBuilder()}>
              <Plus aria-hidden /> {t('newFlow')}
            </Button>
          </>
        }
      />

      <ConnectionGate mode="banner" feature="send automatic replies">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">{content}</div>
          <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            <WindowNote t={t} />
            <Card>
              <p className="flex items-center gap-2 text-lg font-semibold">
                <ShieldCheck className="size-5" aria-hidden /> {t('optTitle')}
              </p>
              <Help>{t('optAuto')}</Help>
            </Card>
          </div>
        </div>
      </ConnectionGate>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl">{t('deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription className="text-lg">
              {deleting?.name} · {t('deleteDesc')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="grid grid-cols-2 gap-3">
            <AlertDialogCancel className="min-h-14 text-base">{t('deleteNo')}</AlertDialogCancel>
            <AlertDialogAction
              className="min-h-14 bg-destructive text-base text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!deleting) return
                await remove.mutateAsync(deleting.id)
                setDeleting(null)
              }}
            >
              {t('deleteYes')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
