import { Link } from 'react-router'
import { ArrowLeft, CheckCircle2, CircleDot, EllipsisVertical, MailWarning, PanelRight, UserRound } from 'lucide-react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/animate-ui/components/radix/dropdown-menu'
import { ContactAvatar } from '@/components/shared/ContactAvatar'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatPhone } from '@/lib/phone'
import { cn } from '@/lib/utils'
import type { InboxConversation } from '../useInbox'

type Props = {
  conversation: InboxConversation | null | undefined
  panelOpen: boolean
  onTogglePanel: () => void
  onToggleStatus: () => void
  onMarkUnread: () => void
  statusPending?: boolean
}

export function ThreadHeader({ conversation: c, panelOpen, onTogglePanel, onToggleStatus, onMarkUnread, statusPending }: Props) {
  const name = c?.contact?.name?.trim() || formatPhone(c?.contact?.phone) || 'Unknown contact'
  const closed = c?.status === 'closed'

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b bg-background/95 px-2 backdrop-blur sm:px-4">
      <Button asChild variant="ghost" size="icon" className="md:hidden" aria-label="Back to conversations">
        <Link to="/inbox">
          <ArrowLeft />
        </Link>
      </Button>

      {c ? (
        <button
          type="button"
          onClick={onTogglePanel}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-1 pr-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label={`${name} — ${panelOpen ? 'hide' : 'show'} contact details`}
        >
          <ContactAvatar name={c.contact?.name} phone={c.contact?.phone} seed={c.contact_id} size="md" />
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold">{name}</span>
              {c.contact ? <StatusBadge kind="optIn" status={c.contact.opt_in_status} size="sm" className="max-sm:hidden" /> : null}
            </span>
            <span className="block truncate font-numeric text-xs text-muted-foreground">
              {c.contact?.name ? formatPhone(c.contact.phone) : closed ? 'Closed conversation' : 'Open conversation'}
            </span>
          </span>
        </button>
      ) : (
        <div className="flex flex-1 items-center gap-3" aria-hidden>
          <Skeleton className="size-10 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      )}

      {c ? (
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={onToggleStatus}
            disabled={statusPending}
            className="max-sm:hidden"
            aria-label={closed ? 'Reopen conversation' : 'Close conversation'}
          >
            {closed ? <CircleDot /> : <CheckCircle2 />}
            {closed ? 'Reopen' : 'Close'}
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={onTogglePanel}
                aria-pressed={panelOpen}
                aria-label={panelOpen ? 'Hide contact details' : 'Show contact details'}
                className={cn(panelOpen && 'bg-accent text-foreground')}
              >
                <PanelRight />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Contact details</TooltipContent>
          </Tooltip>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="More conversation actions">
                <EllipsisVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onSelect={onToggleStatus} disabled={statusPending}>
                {closed ? <CircleDot /> : <CheckCircle2 />}
                {closed ? 'Reopen conversation' : 'Close conversation'}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onMarkUnread}>
                <MailWarning /> Mark as unread
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onTogglePanel}>
                <UserRound /> {panelOpen ? 'Hide' : 'View'} contact details
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null}
    </header>
  )
}
