import { Link } from 'react-router'

import {
  FileTextIcon,
  MessageCircleMoreIcon,
  RocketIcon,
  UsersIcon,
  useAnimatedIcon,
  type AnimatedIconComponent,
} from '@/components/animated-icons'
import { cn } from '@/lib/utils'

const ACTIONS: { label: string; description: string; to: string; icon: AnimatedIconComponent; tone: string }[] = [
  { label: 'New campaign', description: 'Broadcast a template', to: '/campaigns/new', icon: RocketIcon, tone: 'bg-primary/10 text-primary' },
  { label: 'Import contacts', description: 'Upload a CSV', to: '/contacts', icon: UsersIcon, tone: 'bg-info/12 text-info' },
  {
    label: 'Create template',
    description: 'Submit for review',
    to: '/templates/new',
    icon: FileTextIcon,
    tone: 'bg-highlight/20 text-highlight-foreground dark:text-highlight',
  },
  { label: 'Open inbox', description: 'Reply to customers', to: '/inbox', icon: MessageCircleMoreIcon, tone: 'bg-success/12 text-success' },
]

function ActionTile({ action }: { action: (typeof ACTIONS)[number] }) {
  const icon = useAnimatedIcon()
  const Icon = action.icon
  return (
    <Link
      to={action.to}
      {...icon.handlers}
      className="group flex min-h-11 items-center gap-3 rounded-lg border bg-background/60 p-3 transition-[border-color,box-shadow,background-color] outline-none hover:border-primary/30 hover:bg-accent/40 hover:shadow-sm focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', action.tone)}>
        <Icon ref={icon.ref} size={18} className="flex items-center" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{action.label}</span>
        <span className="block truncate text-xs text-muted-foreground">{action.description}</span>
      </span>
    </Link>
  )
}

export function QuickActions() {
  return (
    <section className="rounded-xl border bg-card p-5 shadow-xs" aria-labelledby="quick-actions-title">
      <h2 id="quick-actions-title" className="mb-3 text-base font-semibold tracking-tight">
        Quick actions
      </h2>
      <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
        {ACTIONS.map((a) => (
          <ActionTile key={a.to} action={a} />
        ))}
      </div>
    </section>
  )
}
