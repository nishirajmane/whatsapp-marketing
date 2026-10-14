import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CalendarPlus, Check, Clock, ExternalLink, Mail, MessageSquareText, Pencil, Phone, Tag as TagIcon, X } from 'lucide-react'
import { toast } from 'sonner'

import { ContactAvatar } from '@/components/shared/ContactAvatar'
import { CopyButton } from '@/components/shared/CopyButton'
import { EmptyState } from '@/components/shared/EmptyState'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { TagBadge } from '@/components/shared/TagBadge'
import { TagPicker } from '@/components/shared/TagPicker'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { useWorkspaceId } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import {
  addTagsToContacts,
  formatDuration,
  isWindowOpen,
  OPT_IN_OPTIONS,
  optInPatch,
  removeTagsFromContacts,
  SOURCE_LABELS,
  updateContact,
  windowRemainingMs,
} from '@/lib/contacts'
import { formatDateTime, formatRelativeLong } from '@/lib/format'
import { formatPhone } from '@/lib/phone'
import { qk } from '@/lib/queryKeys'
import type { Contact, ContactWithTags, Json, OptInStatus, Tag } from '@/lib/types'
import { cn } from '@/lib/utils'
import { patchContactCache, useInboxContact } from '../useInbox'
import { useNow } from '../useNow'

function Section({ title, icon: Icon, children, action }: { title: string; icon: typeof Mail; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="space-y-2.5 border-b px-4 py-4 last:border-b-0">
      <div className="flex items-center gap-2">
        <Icon className="size-3.5 text-muted-foreground" aria-hidden />
        <h3 className="flex-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-medium break-words">{children}</dd>
    </div>
  )
}

function attrValue(v: Json | undefined): string {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

export function useContactMutations(contactId: string) {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  const invalidateLists = () => {
    void queryClient.invalidateQueries({ queryKey: qk.contacts(ws) })
  }

  const update = useMutation({
    mutationFn: (patch: Partial<Contact>) => updateContact(ws, contactId, patch),
    onMutate: (patch) => {
      const prev = queryClient.getQueryData<ContactWithTags | null>(qk.contact(ws, contactId))
      patchContactCache(queryClient, ws, contactId, patch)
      return { prev }
    },
    onError: (err, _patch, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(qk.contact(ws, contactId), ctx.prev)
      toast.error(getErrorMessage(err, 'Could not update contact'))
    },
    onSuccess: (_d, patch) => {
      invalidateLists()
      if ('name' in patch || 'opt_in_status' in patch) void queryClient.invalidateQueries({ queryKey: qk.conversations(ws) })
    },
  })

  const toggleTag = useMutation({
    mutationFn: async ({ tag, add }: { tag: Tag; add: boolean }) =>
      add ? addTagsToContacts(ws, [contactId], [tag.id]) : removeTagsFromContacts(ws, [contactId], [tag.id]),
    onMutate: ({ tag, add }) => {
      const prev = queryClient.getQueryData<ContactWithTags | null>(qk.contact(ws, contactId))
      if (prev) {
        const tags = add ? [...prev.tags.filter((t) => t.id !== tag.id), tag].sort((a, b) => a.name.localeCompare(b.name)) : prev.tags.filter((t) => t.id !== tag.id)
        patchContactCache(queryClient, ws, contactId, { tags })
      }
      return { prev }
    },
    onError: (err, _v, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(qk.contact(ws, contactId), ctx.prev)
      toast.error(getErrorMessage(err, 'Could not update tags'))
    },
    onSuccess: invalidateLists,
  })

  return { update, toggleTag }
}

function EditableIdentity({ contact }: { contact: ContactWithTags }) {
  const { update } = useContactMutations(contact.id)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(contact.name ?? '')
  const [email, setEmail] = useState(contact.email ?? '')
  const emailInvalid = !!email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

  useEffect(() => {
    if (!editing) {
      setName(contact.name ?? '')
      setEmail(contact.email ?? '')
    }
  }, [contact.name, contact.email, editing])

  const save = async () => {
    if (emailInvalid) return
    try {
      await update.mutateAsync({ name: name.trim() || null, email: email.trim() || null })
      setEditing(false)
      toast.success('Contact updated')
    } catch {
      /* toast in onError */
    }
  }

  if (editing) {
    return (
      <form
        className="w-full space-y-2"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" aria-label="Name" autoFocus maxLength={120} />
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          aria-label="Email"
          aria-invalid={emailInvalid}
        />
        {emailInvalid ? <p className="text-xs text-destructive">Enter a valid email address.</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
            <X /> Cancel
          </Button>
          <Button type="submit" size="sm" disabled={update.isPending || emailInvalid}>
            {update.isPending ? <Spinner /> : <Check />} Save
          </Button>
        </div>
      </form>
    )
  }

  return (
    <div className="flex w-full min-w-0 flex-col items-center gap-1 text-center">
      <div className="flex max-w-full items-center gap-1">
        <h2 className="truncate text-base font-semibold">{contact.name || formatPhone(contact.phone)}</h2>
        <Button type="button" variant="ghost" size="icon-xs" onClick={() => setEditing(true)} aria-label="Edit name and email">
          <Pencil />
        </Button>
      </div>
      <p className="flex items-center gap-1 font-numeric text-sm text-muted-foreground">
        {formatPhone(contact.phone)}
        <CopyButton value={`+${contact.phone}`} variant="ghost" size="icon-sm" toastMessage="Phone number copied" aria-label="Copy phone number" />
      </p>
      {contact.email ? (
        <a href={`mailto:${contact.email}`} className="max-w-full truncate text-sm text-primary-ink hover:underline">
          {contact.email}
        </a>
      ) : null}
    </div>
  )
}

function NotesEditor({ contact }: { contact: ContactWithTags }) {
  const { update } = useContactMutations(contact.id)
  const [notes, setNotes] = useState(contact.notes ?? '')
  const dirty = notes !== (contact.notes ?? '')

  useEffect(() => {
    setNotes(contact.notes ?? '')
  }, [contact.notes])

  return (
    <div className="space-y-2">
      <Textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Add private notes for your team…"
        aria-label="Notes"
        rows={3}
        maxLength={4000}
        className="min-h-20 resize-y text-sm"
      />
      {dirty ? (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => setNotes(contact.notes ?? '')}>
            Discard
          </Button>
          <Button
            size="sm"
            disabled={update.isPending}
            onClick={() =>
              update.mutate(
                { notes: notes.trim() || null },
                { onSuccess: () => toast.success('Notes saved') },
              )
            }
          >
            {update.isPending ? <Spinner /> : null} Save notes
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export function ContactPanelSkeleton() {
  return (
    <div className="space-y-4 p-4" aria-hidden>
      <div className="flex flex-col items-center gap-2 py-2">
        <Skeleton className="size-16 rounded-full" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-24" />
      </div>
      <Skeleton className="h-20 w-full rounded-lg" />
      <Skeleton className="h-16 w-full rounded-lg" />
      <Skeleton className="h-24 w-full rounded-lg" />
    </div>
  )
}

export function ContactPanel({ contactId, className }: { contactId: string; className?: string }) {
  const { data: contact, isPending, isError, error } = useInboxContact(contactId)
  const { update, toggleTag } = useContactMutations(contactId)
  const now = useNow(60_000)

  if (isPending) return <ContactPanelSkeleton />
  if (isError || !contact) {
    return (
      <EmptyState
        className="m-4"
        size="sm"
        icon={AlertTriangle}
        title={isError ? 'Couldn’t load contact' : 'Contact not found'}
        description={isError ? getErrorMessage(error) : 'This contact may have been deleted.'}
      />
    )
  }

  const windowOpen = isWindowOpen(contact.last_inbound_at, now)
  const attributes = Object.entries(contact.attributes ?? {})

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="flex flex-col items-center gap-3 border-b px-4 pt-6 pb-5">
        <ContactAvatar name={contact.name} phone={contact.phone} seed={contact.id} size="xl" />
        <EditableIdentity contact={contact} />
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <StatusBadge kind="optIn" status={contact.opt_in_status} size="sm" />
          <span
            className={cn(
              'inline-flex h-5 items-center gap-1 rounded-full px-1.5 text-[11px] font-medium ring-1 ring-inset',
              windowOpen ? 'bg-muted text-primary-ink ring-primary/25' : 'bg-muted text-muted-foreground ring-border',
            )}
          >
            <Clock className="size-3" aria-hidden />
            {windowOpen ? `24h window · ${formatDuration(windowRemainingMs(contact.last_inbound_at, now))} left` : 'Window closed'}
          </span>
        </div>
      </div>

      <Section title="Subscription" icon={MessageSquareText}>
        <Select
          value={contact.opt_in_status}
          onValueChange={(v) => update.mutate(optInPatch(v as OptInStatus), { onSuccess: () => toast.success('Opt-in status updated') })}
        >
          <SelectTrigger className="w-full" aria-label="Opt-in status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {OPT_IN_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {OPT_IN_OPTIONS.find((o) => o.value === contact.opt_in_status)?.description}. Only mark contacts as opted in when you have their consent.
        </p>
      </Section>

      <Section
        title="Tags"
        icon={TagIcon}
        action={
          <TagPicker
            align="end"
            selected={contact.tags.map((t) => t.id)}
            onToggle={(tag, was) => toggleTag.mutate({ tag, add: !was })}
          />
        }
      >
        {contact.tags.length ? (
          <div className="flex flex-wrap gap-1.5">
            {contact.tags.map((t) => (
              <TagBadge key={t.id} name={t.name} color={t.color} onRemove={() => toggleTag.mutate({ tag: t, add: false })} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No tags yet. Tags let you target campaigns.</p>
        )}
      </Section>

      <Section title="Notes" icon={Pencil}>
        <NotesEditor contact={contact} />
      </Section>

      {attributes.length ? (
        <Section title="Attributes" icon={TagIcon}>
          <dl className="space-y-1.5">
            {attributes.map(([k, v]) => (
              <Row key={k} label={k}>
                <span className="font-normal">{attrValue(v)}</span>
              </Row>
            ))}
          </dl>
        </Section>
      ) : null}

      <Section title="Details" icon={CalendarPlus}>
        <dl className="space-y-1.5">
          <Row label="Phone">
            <span className="font-numeric font-normal">
              <Phone className="mr-1 inline size-3 text-muted-foreground" aria-hidden />+{contact.phone}
            </span>
          </Row>
          <Row label="Source">
            <span className="font-normal">{SOURCE_LABELS[contact.source] ?? contact.source}</span>
          </Row>
          <Row label="Created">
            <span className="font-normal" title={formatDateTime(contact.created_at)}>
              {formatRelativeLong(contact.created_at)}
            </span>
          </Row>
          <Row label="Last inbound">
            <span className="font-normal" title={formatDateTime(contact.last_inbound_at)}>
              {contact.last_inbound_at ? formatRelativeLong(contact.last_inbound_at) : 'Never'}
            </span>
          </Row>
        </dl>
        <Button asChild variant="outline" size="sm" className="mt-2 w-full">
          <Link to={`/contacts?contact=${contact.id}`}>
            <ExternalLink /> Open in Contacts
          </Link>
        </Button>
      </Section>
    </div>
  )
}
