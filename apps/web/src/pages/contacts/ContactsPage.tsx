import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence } from 'motion/react'
import { AlertTriangle, Download, FileUp, RotateCcw, SearchX, Tags, Users } from 'lucide-react'
import { toast } from 'sonner'

import { PlusIcon, useAnimatedIcon } from '@/components/animated-icons'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/animate-ui/components/radix/dropdown-menu'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { DataTablePagination } from '@/components/shared/DataTablePagination'
import { EmptyState } from '@/components/shared/EmptyState'
import { ContactLimitTooltip } from '@/components/shared/ContactLimitTooltip'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useTags } from '@/hooks/useTags'
import { usePlanUsage } from '@/hooks/usePlanUsage'
import { useWorkspaceId } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { addTagsToContacts, optInPatch, removeTagsFromContacts } from '@/lib/contacts'
import { datedFilename, downloadCsv, toCsv } from '@/lib/csv'
import { formatNumber, plural } from '@/lib/format'
import { formatPhone } from '@/lib/phone'
import { qk } from '@/lib/queryKeys'
import type { ContactWithTags } from '@/lib/types'
import { BulkActionsBar } from './components/BulkActionsBar'
import { ContactDetailSheet } from './components/ContactDetailSheet'
import { ContactFormSheet, type EditableContact } from './components/ContactFormSheet'
import { ContactsList } from './components/ContactsList'
import { ContactsToolbar } from './components/ContactsToolbar'
import { ImportDialog } from './components/import/ImportDialog'
import { downloadSample } from './components/import/downloads'
import { TagManagerDialog } from './components/TagManagerDialog'
import {
  bulkUpdateContacts,
  contactsToCsvRows,
  deleteContacts,
  EMPTY_FILTERS,
  fetchContactsForExport,
  hasActiveFilters,
  useContactList,
  useHasContacts,
  type ContactFilters,
  type ContactRow,
  type ContactSort,
} from './useContacts'

const PAGE_SIZES = [25, 50, 100]

export default function ContactsPage() {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  const { byId: tagsById } = useTags()
  const [params, setParams] = useSearchParams()
  const addIcon = useAnimatedIcon()
  const { contactsRemaining } = usePlanUsage()
  const atContactLimit = contactsRemaining === 0

  const [filters, setFilters] = useState<ContactFilters>(EMPTY_FILTERS)
  const [sort, setSort] = useState<ContactSort>('created_at')
  const [ascending, setAscending] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<EditableContact | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [tagsOpen, setTagsOpen] = useState(false)
  const [deleting, setDeleting] = useState<ContactRow | null>(null)
  const [exporting, setExporting] = useState(false)

  const detailId = params.get('contact')
  const setDetailId = (id: string | null) => {
    const next = new URLSearchParams(params)
    if (id) next.set('contact', id)
    else next.delete('contact')
    setParams(next, { replace: !id })
  }

  const listParams = useMemo(() => ({ ...filters, page, pageSize, sort, ascending }), [filters, page, pageSize, sort, ascending])
  const list = useContactList(listParams)
  const hasContacts = useHasContacts()
  const rows = useMemo(() => list.data?.rows ?? [], [list.data])
  const total = list.data?.total ?? 0
  const filtered = hasActiveFilters(filters)

  // Reset page + selection when the query changes.
  useEffect(() => {
    setPage(1)
    setSelected(new Set())
  }, [filters, sort, ascending, pageSize])

  // Clamp page if rows were deleted.
  useEffect(() => {
    if (!list.isPlaceholderData && list.data && page > 1 && rows.length === 0) setPage((p) => Math.max(1, Math.min(p - 1, Math.ceil(total / pageSize))))
  }, [list.data, list.isPlaceholderData, page, rows.length, total, pageSize])

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: qk.contacts(ws) })
    void queryClient.invalidateQueries({ queryKey: [...qk.tags(ws), 'counts'] })
  }

  const ids = [...selected]

  const exportCsv = async (onlyIds?: string[]) => {
    setExporting(true)
    const toastId = toast.loading('Preparing export…')
    try {
      const data = await fetchContactsForExport(ws, filters, {
        ids: onlyIds,
        onProgress: (loaded, t) =>
          toast.loading(`Exporting ${formatNumber(loaded)}${t ? ` of ${formatNumber(t)}` : ''} contacts…`, { id: toastId }),
      })
      if (!data.length) {
        toast.info('Nothing to export', { id: toastId })
        return
      }
      const { columns, data: csvRows } = contactsToCsvRows(data, tagsById)
      downloadCsv(toCsv(csvRows, columns), datedFilename('contacts'))
      toast.success(`Exported ${plural(data.length, 'contact')}`, { id: toastId })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Export failed'), { id: toastId })
    } finally {
      setExporting(false)
    }
  }

  const openEdit = (row: EditableContact) => {
    setEditing(row)
    setFormOpen(true)
  }

  const openEditById = (id: string) => {
    const row = rows.find((r) => r.id === id)
    if (row) openEdit(row)
    else {
      // Contact opened from a deep link may not be on this page — build from cache.
      const cached = queryClient.getQueryData<ContactWithTags | null>(qk.contact(ws, id))
      if (cached) openEdit({ ...cached, tags: cached.tags.map((t) => ({ tag_id: t.id })) })
    }
  }

  const firstRun = hasContacts.data === false && !filtered

  const headerActions = (
    <>
      <Button variant="outline" onClick={() => setImportOpen(true)}>
        <FileUp /> Import
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" disabled={exporting} aria-label="More contact actions" className="max-sm:flex-none">
            {exporting ? <Spinner /> : <Download />}
            <span className="max-sm:hidden">Export</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onSelect={() => void exportCsv()} disabled={!total}>
            <Download /> Export {filtered ? 'filtered' : 'all'} ({formatNumber(total)})
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setTagsOpen(true)}>
            <Tags /> Manage tags
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={downloadSample}>
            <FileUp /> Download sample CSV
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ContactLimitTooltip active={atContactLimit}>
        <Button
          {...addIcon.handlers}
          disabled={atContactLimit}
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
        >
          <PlusIcon ref={addIcon.ref} size={16} className="flex items-center" /> Add contact
        </Button>
      </ContactLimitTooltip>
    </>
  )

  let content
  if (list.isError) {
    content = (
      <EmptyState
        icon={AlertTriangle}
        title="Couldn’t load contacts"
        description={getErrorMessage(list.error)}
        action={
          <Button variant="outline" onClick={() => void list.refetch()}>
            <RotateCcw /> Retry
          </Button>
        }
      />
    )
  } else if (firstRun) {
    content = (
      <EmptyState
        icon={Users}
        size="lg"
        title="Add your first contacts"
        description="Import a CSV from Excel, Google Sheets or your CRM — we’ll normalise phone numbers and keep track of WhatsApp consent. Or add someone manually."
        action={
          <>
            <Button onClick={() => setImportOpen(true)}>
              <FileUp /> Import CSV
            </Button>
            <ContactLimitTooltip active={atContactLimit}>
              <Button
                variant="outline"
                disabled={atContactLimit}
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
              >
                Add contact
              </Button>
            </ContactLimitTooltip>
            <Button variant="ghost" onClick={downloadSample}>
              <Download /> Sample CSV
            </Button>
          </>
        }
      />
    )
  } else if (!list.isPending && !rows.length) {
    content = (
      <EmptyState
        icon={SearchX}
        title="No contacts match"
        description="Try a different search or clear the filters."
        action={
          <Button variant="outline" onClick={() => setFilters(EMPTY_FILTERS)}>
            Clear filters
          </Button>
        }
      />
    )
  } else {
    content = (
      <>
        <ContactsList
          rows={rows}
          loading={list.isPending}
          selected={selected}
          onToggle={(id) =>
            setSelected((s) => {
              const next = new Set(s)
              if (next.has(id)) next.delete(id)
              else next.add(id)
              return next
            })
          }
          onTogglePage={(select) =>
            setSelected((s) => {
              const next = new Set(s)
              for (const r of rows) {
                if (select) next.add(r.id)
                else next.delete(r.id)
              }
              return next
            })
          }
          onOpen={setDetailId}
          onEdit={openEdit}
          onDelete={setDeleting}
          sort={sort}
          ascending={ascending}
          onSort={(col) => {
            if (col === sort) setAscending((a) => !a)
            else {
              setSort(col)
              setAscending(col === 'name')
            }
          }}
        />
        {total > 0 ? (
          <DataTablePagination
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={PAGE_SIZES}
            itemLabel="contacts"
            selectedCount={selected.size}
            isFetching={list.isFetching && list.isPlaceholderData}
          />
        ) : null}
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Contacts"
        description="Everyone you can reach on WhatsApp — with tags, consent status and history."
        actions={headerActions}
      >
        {!firstRun ? (
          <ContactsToolbar
            filters={filters}
            onFiltersChange={setFilters}
            sort={sort}
            ascending={ascending}
            onSortChange={(s, a) => {
              setSort(s)
              setAscending(a)
            }}
          />
        ) : null}
      </PageHeader>

      {content}

      <AnimatePresence>
        {selected.size > 0 ? (
          <BulkActionsBar
            key="bulk"
            count={selected.size}
            onClear={() => setSelected(new Set())}
            onAddTag={async (tag) => {
              await addTagsToContacts(ws, ids, [tag.id])
              invalidate()
            }}
            onRemoveTag={async (tag) => {
              await removeTagsFromContacts(ws, ids, [tag.id])
              invalidate()
            }}
            onSetOptIn={async (status) => {
              await bulkUpdateContacts(ws, ids, optInPatch(status))
              invalidate()
            }}
            onExport={() => exportCsv(ids)}
            onDelete={async () => {
              await deleteContacts(ws, ids)
              setSelected(new Set())
              invalidate()
              void queryClient.invalidateQueries({ queryKey: qk.conversations(ws) })
              void queryClient.invalidateQueries({ queryKey: qk.inboxUnread(ws) })
            }}
          />
        ) : null}
      </AnimatePresence>

      <ContactFormSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        contact={editing}
        onSaved={() => void queryClient.invalidateQueries({ queryKey: [...qk.tags(ws), 'counts'] })}
      />
      <ContactDetailSheet contactId={detailId} onOpenChange={(o) => !o && setDetailId(null)} onEdit={openEditById} />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
      <TagManagerDialog open={tagsOpen} onOpenChange={setTagsOpen} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name || formatPhone(deleting?.phone) || 'contact'}?`}
        description="Their conversation and message history are deleted too. This can’t be undone."
        confirmLabel="Delete contact"
        onConfirm={async () => {
          if (!deleting) return
          await deleteContacts(ws, [deleting.id])
          setSelected((s) => {
            const next = new Set(s)
            next.delete(deleting.id)
            return next
          })
          toast.success('Contact deleted')
          invalidate()
          void queryClient.invalidateQueries({ queryKey: qk.conversations(ws) })
        }}
      />
    </>
  )
}
