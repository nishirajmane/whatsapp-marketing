import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AlertTriangle, ArrowRight, Hand, KeyRound, MessageSquareOff, MessageSquareReply, RotateCcw, Sparkles, Workflow } from 'lucide-react'

import { PlusIcon, useAnimatedIcon } from '@/components/animated-icons'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { ConnectionGate } from '@/components/shared/ConnectionGate'
import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useWorkspace } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { AutomationCard } from './components/AutomationCard'
import { AutomationDialog, type AutomationDraft } from './components/AutomationDialog'
import { useAutomationMutations, useAutomations, type AutomationWithTemplate } from './useAutomations'

const STARTERS: { title: string; description: string; icon: typeof Hand; draft: AutomationDraft }[] = [
  {
    title: 'Welcome reply',
    description: 'Greet every new contact the first time they message you.',
    icon: Hand,
    draft: {
      name: 'Welcome reply',
      trigger_type: 'welcome',
      response_type: 'text',
      response_text:
        'Hi! 👋 Thanks for messaging us.\n\nWe’ve received your message and a team member will reply shortly. Reply *PRICE* for our price list or *STOP* to unsubscribe.',
      priority: 0,
      is_active: true,
    },
  },
  {
    title: '“PRICE” keyword',
    description: 'Send your price list whenever someone asks for prices.',
    icon: KeyRound,
    draft: {
      name: 'Price list',
      trigger_type: 'keyword',
      keywords: ['PRICE', 'PRICES', 'PRICING'],
      match_type: 'contains',
      response_type: 'text',
      response_text:
        'Here’s our current price list 💰\n\n• *Starter* — ₹499/month\n• *Growth* — ₹1,499/month\n• *Pro* — ₹3,999/month\n\nReply with the plan name and we’ll get you set up!',
      priority: 10,
      is_active: true,
    },
  },
]

function HowItWorks() {
  const steps = [
    { n: 1, title: 'A customer messages you', body: 'Any message to your WhatsApp number arrives through the webhook.' },
    { n: 2, title: 'Opt-out/in keywords first', body: 'STOP / START style keywords update consent and reply — automations are skipped.' },
    { n: 3, title: 'Rules are matched', body: 'The welcome rule fires on a contact’s first message; the highest-priority matching keyword rule replies.' },
  ]
  return (
    <section className="rounded-xl border bg-card p-5 shadow-xs">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <Sparkles className="size-4 text-highlight" aria-hidden /> How it works
      </h2>
      <ol className="mt-4 space-y-3.5">
        {steps.map((s) => (
          <li key={s.n} className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted font-numeric text-xs font-semibold text-primary-ink">{s.n}</span>
            <div className="space-y-0.5">
              <p className="text-sm font-medium">{s.title}</p>
              <p className="text-xs text-muted-foreground">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
        Replies are sent instantly as free-form text because the customer just opened the 24-hour window. At most one welcome and one keyword reply are sent per message.
      </p>
    </section>
  )
}

function OptKeywordsCard() {
  const { workspace, canManage } = useWorkspace()
  const out = workspace?.opt_out_keywords ?? []
  const inKw = workspace?.opt_in_keywords ?? []
  const chips = (list: string[]) =>
    list.slice(0, 4).map((k) => (
      <span key={k} className="inline-flex h-5 items-center rounded bg-secondary px-1.5 font-mono text-[11px] font-medium ring-1 ring-border">
        {k}
      </span>
    ))
  return (
    <section className="rounded-xl border bg-card p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Opt-out &amp; opt-in</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Handled automatically — no rule needed.</p>
        </div>
        <span className="rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success ring-1 ring-success/25 ring-inset">Always on</span>
      </div>
      <dl className="mt-4 space-y-3">
        <div className="flex gap-3">
          <MessageSquareOff className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
          <div className="min-w-0 space-y-1">
            <dt className="text-xs font-medium">Unsubscribe</dt>
            <dd className="flex flex-wrap gap-1">
              {chips(out)}
              {out.length > 4 ? <span className="text-[11px] text-muted-foreground">+{out.length - 4}</span> : null}
            </dd>
          </div>
        </div>
        <div className="flex gap-3">
          <MessageSquareReply className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          <div className="min-w-0 space-y-1">
            <dt className="text-xs font-medium">Re-subscribe</dt>
            <dd className="flex flex-wrap gap-1">
              {inKw.length ? chips(inKw) : <span className="text-xs text-muted-foreground">None</span>}
              {inKw.length > 4 ? <span className="text-[11px] text-muted-foreground">+{inKw.length - 4}</span> : null}
            </dd>
          </div>
        </div>
      </dl>
      <Button asChild variant="outline" size="sm" className="mt-4 w-full">
        <Link to="/settings?tab=workspace">
          {canManage ? 'Edit keywords & replies' : 'View in settings'} <ArrowRight />
        </Link>
      </Button>
    </section>
  )
}

function ListSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="space-y-3 rounded-xl border bg-card p-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-xl" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-2/3" />
            </div>
            <Skeleton className="h-5 w-8 rounded-full" />
          </div>
          <Skeleton className="h-16 w-full rounded-lg" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      ))}
    </div>
  )
}

export default function AutomationsPage() {
  const query = useAutomations()
  const { toggle, remove, duplicate } = useAutomationMutations()
  const addIcon = useAnimatedIcon()
  const [dialog, setDialog] = useState<{ open: boolean; automation: AutomationWithTemplate | null; draft: AutomationDraft | null }>({
    open: false,
    automation: null,
    draft: null,
  })
  const [deleting, setDeleting] = useState<AutomationWithTemplate | null>(null)

  const list = query.data ?? []
  const openNew = (draft: AutomationDraft | null = null) => setDialog({ open: true, automation: null, draft })
  const active = list.filter((a) => a.is_active).length

  let content
  if (query.isPending) content = <ListSkeleton />
  else if (query.isError) {
    content = (
      <EmptyState
        icon={AlertTriangle}
        title="Couldn’t load automations"
        description={getErrorMessage(query.error)}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            <RotateCcw /> Retry
          </Button>
        }
      />
    )
  } else if (!list.length) {
    content = (
      <EmptyState
        icon={Workflow}
        size="md"
        title="Reply instantly, 24/7"
        description="Start from a ready-made automation or build your own. You can edit everything before it goes live."
      >
        <div className="relative mt-4 grid w-full max-w-xl gap-3 text-left sm:grid-cols-2">
          {STARTERS.map((s) => (
            <button
              key={s.title}
              type="button"
              onClick={() => openNew(s.draft)}
              className="group flex flex-col gap-2 rounded-xl border bg-background p-4 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-primary-ink">
                <s.icon className="size-4" aria-hidden />
              </span>
              <span className="text-sm font-semibold">{s.title}</span>
              <span className="text-xs text-muted-foreground">{s.description}</span>
              <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary-ink">
                Use this <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
            </button>
          ))}
        </div>
        <Button variant="ghost" className="relative mt-2" onClick={() => openNew()}>
          Start from scratch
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
            onEdit={() => setDialog({ open: true, automation: a, draft: null })}
            onDuplicate={() => duplicate.mutate(a)}
            onDelete={() => setDeleting(a)}
            onToggle={(is_active) => toggle.mutate({ id: a.id, is_active })}
            toggling={toggle.isPending && toggle.variables?.id === a.id}
          />
        ))}
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Automations"
        description="Keyword auto-replies and welcome messages that answer customers instantly."
        actions={
          <Button {...addIcon.handlers} onClick={() => openNew()}>
            <PlusIcon ref={addIcon.ref} size={16} className="flex items-center" /> New automation
          </Button>
        }
      />

      <ConnectionGate mode="banner" feature="send automatic replies">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-3">
            {list.length ? (
              <p className="text-sm text-muted-foreground">
                <span className="font-numeric font-medium text-foreground">{active}</span> of {list.length} active · evaluated by priority, highest first
              </p>
            ) : null}
            {content}
          </div>
          <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            <OptKeywordsCard />
            <HowItWorks />
          </div>
        </div>
      </ConnectionGate>

      <AutomationDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        automation={dialog.automation}
        draft={dialog.draft}
        existing={list}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete “${deleting?.name}”?`}
        description="It stops replying immediately. Run history is removed. This can’t be undone."
        confirmLabel="Delete automation"
        onConfirm={async () => {
          if (deleting) await remove.mutateAsync(deleting.id)
          toast.success('Automation deleted')
          setDeleting(null)
        }}
      />
    </>
  )
}
