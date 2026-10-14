import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Megaphone, MessageCircle, MessagesSquare, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/animate-ui/components/radix/sheet'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { ContactAvatar } from '@/components/shared/ContactAvatar'
import { CopyButton } from '@/components/shared/CopyButton'
import { EmptyState } from '@/components/shared/EmptyState'
import { MessageTicks } from '@/components/shared/MessageTicks'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { TagBadge } from '@/components/shared/TagBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { useWorkspaceId } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { fetchContactWithTags, SOURCE_LABELS } from '@/lib/contacts'
import { formatDate, formatDateTime, formatRelative } from '@/lib/format'
import { formatPhone } from '@/lib/phone'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import type { CampaignStatus, Json, Message, RecipientStatus } from '@/lib/types'
import { deleteContacts } from '../useContacts'

type Props = {
  contactId: string | null
  onOpenChange: (open: boolean) => void
  onEdit: (contactId: string) => void
}

type RecipientHistory = {
  id: string
  status: RecipientStatus
  sent_at: string | null
  created_at: string
  replied_at: string | null
  error_message: string | null
  campaign: { id: string; name: string; status: CampaignStatus } | null
}

function useContactDetail(contactId: string | null) {
  const ws = useWorkspaceId()
  const enabled = !!contactId
  const id = contactId ?? ''
  const contact = useQuery({ queryKey: qk.contact(ws, id), enabled, queryFn: () => fetchContactWithTags(ws, id) })
  const messages = useQuery({
    queryKey: [...qk.contact(ws, id), 'messages'],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('messages')
        .select('id, direction, type, body, status, template_name, created_at, campaign_id')
        .eq('workspace_id', ws)
        .eq('contact_id', id)
        .order('created_at', { ascending: false })
        .limit(10)
      if (error) throw error
      return data as Pick<Message, 'id' | 'direction' | 'type' | 'body' | 'status' | 'template_name' | 'created_at' | 'campaign_id'>[]
    },
  })
  const campaigns = useQuery({
    queryKey: [...qk.contact(ws, id), 'campaigns'],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('campaign_recipients')
        .select('id, status, sent_at, created_at, replied_at, error_message, campaign:campaigns(id, name, status)')
        .eq('workspace_id', ws)
        .eq('contact_id', id)
        .order('created_at', { ascending: false })
        .limit(20)
      if (error) throw error
      return data as unknown as RecipientHistory[]
    },
  })
  const conversation = useQuery({
    queryKey: [...qk.contact(ws, id), 'conversation'],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from('conversations').select('id').eq('workspace_id', ws).eq('contact_id', id).maybeSingle()
      if (error) throw error
      return data?.id ?? null
    },
  })
  return { contact, messages, campaigns, conversation }
}

function attr(v: Json | undefined) {
  if (v === null || v === undefined) return '—'
  return typeof v === 'object' ? JSON.stringify(v) : String(v)
}

function Block({ title, children, icon: Icon }: { title: string; children: ReactNode; icon: typeof Megaphone }) {
  return (
    <section className="space-y-2.5">
      <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        <Icon className="size-3.5" aria-hidden /> {title}
      </h3>
      {children}
    </section>
  )
}

const listSkeleton = (
  <div className="space-y-2" aria-hidden>
    <Skeleton className="h-12 w-full rounded-lg" />
    <Skeleton className="h-12 w-full rounded-lg" />
  </div>
)

export function ContactDetailSheet({ contactId, onOpenChange, onEdit }: Props) {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  const isMobile = useIsMobile()
  const { contact, messages, campaigns, conversation } = useContactDetail(contactId)
  const c = contact.data

  return (
    <Sheet open={!!contactId} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? 'bottom' : 'right'}
        className={isMobile ? 'h-[92dvh] gap-0 overflow-y-auto rounded-t-2xl p-0' : 'w-full gap-0 overflow-y-auto p-0 sm:w-[460px] sm:max-w-[calc(100vw-2rem)]'}
      >
        <SheetHeader className="sr-only">
          <SheetTitle>{c?.name || 'Contact'}</SheetTitle>
          <SheetDescription>Contact details, recent messages and campaign history.</SheetDescription>
        </SheetHeader>

        {contact.isPending ? (
          <div className="space-y-4 p-6" aria-hidden>
            <div className="flex items-center gap-3">
              <Skeleton className="size-14 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-28" />
              </div>
            </div>
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        ) : contact.isError || !c ? (
          <EmptyState
            className="m-6"
            icon={AlertTriangle}
            title={contact.isError ? 'Couldn’t load contact' : 'Contact not found'}
            description={contact.isError ? getErrorMessage(contact.error) : 'It may have been deleted.'}
          />
        ) : (
          <div className="flex flex-col">
            <div className="flex items-start gap-4 border-b bg-muted/30 px-6 pt-6 pb-5">
              <ContactAvatar name={c.name} phone={c.phone} seed={c.id} size="xl" />
              <div className="min-w-0 flex-1 space-y-1 pr-6">
                <h2 className="truncate text-lg font-semibold tracking-tight">{c.name || formatPhone(c.phone)}</h2>
                <p className="flex items-center gap-1 font-numeric text-sm text-muted-foreground">
                  {formatPhone(c.phone)}
                  <CopyButton value={`+${c.phone}`} variant="ghost" size="icon-sm" toastMessage="Phone number copied" />
                </p>
                {c.email ? (
                  <a href={`mailto:${c.email}`} className="block truncate text-sm text-primary-ink hover:underline">
                    {c.email}
                  </a>
                ) : null}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <StatusBadge kind="optIn" status={c.opt_in_status} size="sm" />
                  {c.tags.map((t) => (
                    <TagBadge key={t.id} name={t.name} color={t.color} size="sm" />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-b px-6 py-3">
              {conversation.data ? (
                <Button asChild size="sm">
                  <Link to={`/inbox/${conversation.data}`}>
                    <MessagesSquare /> Open conversation
                  </Link>
                </Button>
              ) : (
                <Button size="sm" disabled title="No messages exchanged yet">
                  <MessagesSquare /> No conversation yet
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => onEdit(c.id)}>
                <Pencil /> Edit
              </Button>
              <ConfirmDialog
                trigger={
                  <Button size="sm" variant="ghost" className="ml-auto text-destructive hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 /> Delete
                  </Button>
                }
                title={`Delete ${c.name || formatPhone(c.phone)}?`}
                description="Their conversation and message history are deleted too. This can’t be undone."
                confirmLabel="Delete contact"
                onConfirm={async () => {
                  await deleteContacts(ws, [c.id])
                  toast.success('Contact deleted')
                  onOpenChange(false)
                  void queryClient.invalidateQueries({ queryKey: qk.contacts(ws) })
                  void queryClient.invalidateQueries({ queryKey: qk.conversations(ws) })
                  void queryClient.invalidateQueries({ queryKey: qk.inboxUnread(ws) })
                }}
              />
            </div>

            <div className="space-y-6 px-6 py-5">
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border bg-background/60 p-3">
                  <dt className="text-xs text-muted-foreground">Source</dt>
                  <dd className="font-medium">{SOURCE_LABELS[c.source] ?? c.source}</dd>
                </div>
                <div className="rounded-lg border bg-background/60 p-3">
                  <dt className="text-xs text-muted-foreground">Added</dt>
                  <dd className="font-medium" title={formatDateTime(c.created_at)}>
                    {formatDate(c.created_at)}
                  </dd>
                </div>
                <div className="rounded-lg border bg-background/60 p-3">
                  <dt className="text-xs text-muted-foreground">Last message</dt>
                  <dd className="font-medium">{c.last_message_at ? formatRelative(c.last_message_at) : 'Never'}</dd>
                </div>
                <div className="rounded-lg border bg-background/60 p-3">
                  <dt className="text-xs text-muted-foreground">{c.opt_in_status === 'opted_out' ? 'Opted out' : 'Opted in'}</dt>
                  <dd className="font-medium">
                    {formatDate(c.opt_in_status === 'opted_out' ? c.opted_out_at : c.opted_in_at)}
                  </dd>
                </div>
              </dl>

              {c.notes ? (
                <Block title="Notes" icon={Pencil}>
                  <p className="rounded-lg border bg-highlight/8 px-3 py-2 text-sm whitespace-pre-wrap">{c.notes}</p>
                </Block>
              ) : null}

              {Object.keys(c.attributes ?? {}).length ? (
                <Block title="Attributes" icon={Pencil}>
                  <dl className="divide-y rounded-lg border text-sm">
                    {Object.entries(c.attributes).map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-3 px-3 py-2">
                        <dt className="font-mono text-xs text-muted-foreground">{k}</dt>
                        <dd className="min-w-0 text-right break-words">{attr(v)}</dd>
                      </div>
                    ))}
                  </dl>
                </Block>
              ) : null}

              <Block title="Recent messages" icon={MessageCircle}>
                {messages.isPending ? (
                  listSkeleton
                ) : messages.data?.length ? (
                  <ul className="space-y-1.5">
                    {messages.data.map((m) => (
                      <li key={m.id} className="flex items-start gap-2.5 rounded-lg border bg-background/60 px-3 py-2">
                        {m.direction === 'inbound' ? (
                          <ArrowDownLeft className="mt-0.5 size-4 shrink-0 text-primary-ink" aria-label="Received" />
                        ) : (
                          <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Sent" />
                        )}
                        <p className="line-clamp-2 min-w-0 flex-1 text-sm">
                          {m.template_name ? <span className="mr-1 font-mono text-xs text-muted-foreground">[{m.template_name}]</span> : null}
                          {m.body || <span className="text-muted-foreground italic">{m.type}</span>}
                        </p>
                        <span className="flex shrink-0 items-center gap-1 font-numeric text-[11px] text-muted-foreground">
                          {m.direction === 'outbound' ? <MessageTicks status={m.status} size={14} /> : null}
                          {formatRelative(m.created_at, { addSuffix: false })}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">No messages yet.</p>
                )}
              </Block>

              <Block title="Campaign history" icon={Megaphone}>
                {campaigns.isPending ? (
                  listSkeleton
                ) : campaigns.data?.length ? (
                  <ul className="divide-y rounded-lg border">
                    {campaigns.data.map((r) => (
                      <li key={r.id} className="flex items-center gap-3 px-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          {r.campaign ? (
                            <Link to={`/campaigns/${r.campaign.id}`} className="block truncate text-sm font-medium hover:text-primary-ink hover:underline">
                              {r.campaign.name}
                            </Link>
                          ) : (
                            <span className="text-sm text-muted-foreground">Deleted campaign</span>
                          )}
                          <p className="text-xs text-muted-foreground">
                            {r.sent_at ? `Sent ${formatDate(r.sent_at)}` : `Queued ${formatDate(r.created_at)}`}
                            {r.replied_at ? ' · replied' : ''}
                          </p>
                        </div>
                        <StatusBadge kind="recipient" status={r.status} size="sm" />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">Not part of any campaign yet.</p>
                )}
              </Block>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
