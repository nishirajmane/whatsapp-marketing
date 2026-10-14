import { useState } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, FileText, Rocket, Smartphone, Users, Webhook, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export type SetupSignals = {
  connected: boolean
  templates: number
  contacts: number
  campaigns: number
  hasInbound: boolean
}

const STEPS = [
  {
    key: 'connect',
    title: 'Connect your WhatsApp number',
    description: 'Link your WhatsApp Business number through the official Cloud API.',
    cta: 'Connect',
    to: '/settings?tab=whatsapp',
    icon: Smartphone,
    done: (s: SetupSignals) => s.connected,
  },
  {
    key: 'templates',
    title: 'Sync your message templates',
    description: 'Pull approved templates from Meta, or create a new one for review.',
    cta: 'Open templates',
    to: '/templates',
    icon: FileText,
    done: (s: SetupSignals) => s.templates > 0,
  },
  {
    key: 'contacts',
    title: 'Add your contacts',
    description: 'Import a CSV or add people who opted in to hear from you.',
    cta: 'Add contacts',
    to: '/contacts',
    icon: Users,
    done: (s: SetupSignals) => s.contacts > 0,
  },
  {
    key: 'campaign',
    title: 'Launch your first campaign',
    description: 'Send an approved template to your audience and watch it land.',
    cta: 'New campaign',
    to: '/campaigns/new',
    icon: Rocket,
    done: (s: SetupSignals) => s.campaigns > 0,
  },
  {
    key: 'webhook',
    title: 'Configure the webhook',
    description: 'Receive replies and delivery receipts — done once a customer messages you.',
    cta: 'Webhook settings',
    to: '/settings?tab=webhook',
    icon: Webhook,
    done: (s: SetupSignals) => s.hasInbound,
  },
] as const

const storageKey = (ws: string) => `kr:setup-dismissed:${ws}`

function readDismissed(ws: string) {
  try {
    return window.localStorage.getItem(storageKey(ws)) === '1'
  } catch {
    return false
  }
}

export function SetupChecklist({ workspaceId, signals }: { workspaceId: string; signals: SetupSignals }) {
  const [dismissed, setDismissed] = useState(() => readDismissed(workspaceId))
  const steps = STEPS.map((s) => ({ ...s, isDone: s.done(signals) }))
  const doneCount = steps.filter((s) => s.isDone).length
  const allDone = doneCount === steps.length
  const nextKey = steps.find((s) => !s.isDone)?.key
  const pct = Math.round((doneCount / steps.length) * 100)

  const dismiss = () => {
    setDismissed(true)
    try {
      window.localStorage.setItem(storageKey(workspaceId), '1')
    } catch {
      /* storage unavailable — dismiss for this session only */
    }
  }

  return (
    <AnimatePresence initial={false}>
      {!dismissed && !allDone ? (
        <motion.section
          key="setup"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0, marginBottom: 0 }}
          transition={{ duration: 0.25 }}
          aria-labelledby="setup-title"
          className="relative overflow-hidden rounded-xl border bg-card shadow-xs"
        >
          <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative flex flex-col gap-4 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-medium tracking-wide text-primary uppercase">Getting started</p>
              <h2 id="setup-title" className="text-base font-semibold tracking-tight">
                Set up Kynzora Reach
              </h2>
              <p className="text-sm text-muted-foreground">
                {doneCount} of {steps.length} steps complete — finish setup to start sending campaigns.
              </p>
            </div>
            <div className="flex items-center gap-3 sm:w-64">
              <div
                className="h-2 flex-1 overflow-hidden rounded-full bg-primary/15"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                aria-label="Setup progress"
              >
                <motion.div
                  className="h-full rounded-full bg-primary"
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ type: 'spring', stiffness: 80, damping: 18 }}
                />
              </div>
              <span className="font-numeric text-sm font-medium">{pct}%</span>
              <Button variant="ghost" size="icon-sm" onClick={dismiss} aria-label="Dismiss setup checklist">
                <X />
              </Button>
            </div>
          </div>
          <ol className="relative divide-y">
            {steps.map((step, i) => {
              const isNext = step.key === nextKey
              return (
                <li
                  key={step.key}
                  className={cn(
                    'flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-4 sm:px-6',
                    isNext && 'bg-primary/[0.04]',
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                    <span
                      className={cn(
                        'flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors',
                        step.isDone
                          ? 'border-success/30 bg-success text-success-foreground'
                          : isNext
                            ? 'border-primary/40 bg-primary/10 text-primary'
                            : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {step.isDone ? (
                        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300 }}>
                          <Check className="size-4" aria-hidden />
                        </motion.span>
                      ) : (
                        <step.icon className="size-4" aria-hidden />
                      )}
                      <span className="sr-only">{step.isDone ? 'Done: ' : `Step ${i + 1}: `}</span>
                    </span>
                    <div className="min-w-0">
                      <p className={cn('text-sm font-medium', step.isDone && 'text-muted-foreground line-through decoration-muted-foreground/40')}>
                        {step.title}
                      </p>
                      <p className="text-xs text-muted-foreground">{step.description}</p>
                    </div>
                  </div>
                  {!step.isDone ? (
                    <Button asChild size="sm" variant={isNext ? 'default' : 'outline'} className="self-start sm:self-auto">
                      <Link to={step.to}>
                        {step.cta}
                        <ArrowRight data-icon="inline-end" />
                      </Link>
                    </Button>
                  ) : null}
                </li>
              )
            })}
          </ol>
        </motion.section>
      ) : null}
    </AnimatePresence>
  )
}
