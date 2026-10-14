import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AlertTriangle, FileText, FilterX, SearchX } from 'lucide-react'
import { toast } from 'sonner'

import { PlusIcon, RefreshCWIcon, useAnimatedIcon } from '@/components/animated-icons'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { ConnectionGate } from '@/components/shared/ConnectionGate'
import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { SearchInput } from '@/components/shared/SearchInput'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { useWorkspace } from '@/hooks/useWorkspace'
import { ApiError, getErrorMessage } from '@/lib/api'
import { plural } from '@/lib/format'
import { imageHeaderHandle } from '@/lib/media'
import { templatePreviewText } from '@/lib/templates'
import type { Template, TemplateCategory } from '@/lib/types'
import { useMedia } from '@/pages/media/useMedia'
import { TemplateCard, TemplateCardSkeleton } from './components/TemplateCard'
import { TemplateDetailSheet } from './components/TemplateDetailSheet'
import { CATEGORY_INFO, languageLabel, useDeleteTemplate, useSyncTemplates, useTemplates } from './useTemplates'

const STATUS_FILTERS = [
  { value: 'all', label: 'All statuses' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'PENDING', label: 'In review' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'other', label: 'Paused / disabled' },
] as const

function SyncButton({ size = 'default' }: { size?: 'default' | 'sm' }) {
  const navigate = useNavigate()
  const sync = useSyncTemplates()
  const icon = useAnimatedIcon()
  const run = () =>
    sync.mutate(undefined, {
      onSuccess: ({ synced }) => toast.success(`Synced ${plural(synced, 'template')} from Meta`),
      onError: (err) => {
        if (err instanceof ApiError && err.code === 'WHATSAPP_NOT_CONNECTED') {
          toast.error('Connect your WhatsApp number first', {
            description: 'Templates are synced from your WhatsApp Business Account.',
            action: { label: 'Open Settings', onClick: () => navigate('/settings?tab=whatsapp') },
          })
        } else toast.error('Sync failed', { description: getErrorMessage(err) })
      },
    })
  return (
    <Button variant="outline" size={size} onClick={run} disabled={sync.isPending} {...icon.handlers}>
      {sync.isPending ? <Spinner /> : <RefreshCWIcon ref={icon.ref} size={16} className="flex items-center" />}
      {sync.isPending ? 'Syncing…' : 'Sync from Meta'}
    </Button>
  )
}

function TemplatesContent() {
  const navigate = useNavigate()
  const { canManage } = useWorkspace()
  const templates = useTemplates()
  const remove = useDeleteTemplate()
  const media = useMedia()
  // Meta handle → public URL, so image-header templates can show their thumbnail.
  const headerThumbs = useMemo(() => {
    const byHandle = new Map<string, string>()
    for (const a of media.data ?? []) if (a.meta_handle) byHandle.set(a.meta_handle, a.public_url)
    return byHandle
  }, [media.data])

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<string>('all')
  const [category, setCategory] = useState<string>('all')
  const [language, setLanguage] = useState<string>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [toDelete, setToDelete] = useState<Template | null>(null)

  const all = useMemo(() => templates.data ?? [], [templates.data])
  const languages = useMemo(() => [...new Set(all.map((t) => t.language))].sort(), [all])
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return all.filter((t) => {
      if (q && !t.name.toLowerCase().includes(q) && !templatePreviewText(t.components, 500).toLowerCase().includes(q)) return false
      if (status === 'other') {
        if (['APPROVED', 'PENDING', 'REJECTED'].includes(t.status)) return false
      } else if (status !== 'all' && t.status !== status) return false
      if (category !== 'all' && t.category !== category) return false
      if (language !== 'all' && t.language !== language) return false
      return true
    })
  }, [all, search, status, category, language])

  const approvedCount = all.filter((t) => t.status === 'APPROVED').length
  const filtersActive = !!search || status !== 'all' || category !== 'all' || language !== 'all'
  const selected = all.find((t) => t.id === selectedId) ?? null

  const open = (t: Template) => {
    setSelectedId(t.id)
    setSheetOpen(true)
  }
  const use = (t: Template) => navigate(`/campaigns/new?templateId=${encodeURIComponent(t.id)}`)
  const clearFilters = () => {
    setSearch('')
    setStatus('all')
    setCategory('all')
    setLanguage('all')
  }

  if (templates.isError) {
    return (
      <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
        <AlertTriangle />
        <AlertTitle>Couldn’t load templates</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-2">
          {getErrorMessage(templates.error)}
          <Button size="sm" variant="outline" onClick={() => void templates.refetch()}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  if (!templates.isPending && all.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        size="lg"
        title="No templates yet"
        description="WhatsApp only lets businesses start conversations with Meta-approved templates. Sync the ones you already have, or create a new one for review."
        action={
          <>
            <SyncButton />
            <Button asChild>
              <Link to="/templates/new">Create template</Link>
            </Button>
          </>
        }
      />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <SearchInput
          value={search}
          onSearch={setSearch}
          placeholder="Search name or message…"
          className="w-full lg:max-w-xs"
          aria-label="Search templates"
        />
        <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3 lg:flex">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-full lg:w-40" aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-full lg:w-40" aria-label="Filter by category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {(Object.keys(CATEGORY_INFO) as TemplateCategory[]).map((c) => (
                <SelectItem key={c} value={c}>
                  {CATEGORY_INFO[c].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={language} onValueChange={setLanguage}>
            <SelectTrigger className="w-full lg:w-44" aria-label="Filter by language">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All languages</SelectItem>
              {languages.map((l) => (
                <SelectItem key={l} value={l}>
                  {languageLabel(l)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {filtersActive ? (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="self-start lg:self-auto">
            <FilterX /> Clear
          </Button>
        ) : null}
        <p className="text-sm text-muted-foreground lg:ml-auto" aria-live="polite">
          {templates.isPending ? 'Loading…' : `${plural(filtered.length, 'template')} · ${approvedCount} approved`}
        </p>
      </div>

      {templates.isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <TemplateCardSkeleton key={i} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No templates match your filters"
          description="Try a different search or clear the filters."
          action={
            <Button variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((t) => (
            <TemplateCard
              key={t.id}
              template={t}
              onOpen={() => open(t)}
              onUse={() => use(t)}
              onDelete={() => setToDelete(t)}
              canDelete={canManage}
              headerThumbUrl={headerThumbs.get(imageHeaderHandle(t.components) ?? '') ?? null}
            />
          ))}
        </div>
      )}

      <TemplateDetailSheet
        template={selected}
        open={sheetOpen && !!selected}
        onOpenChange={setSheetOpen}
        onUse={use}
        onDelete={(t) => setToDelete(t)}
        canDelete={canManage}
      />

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete “${toDelete?.name ?? ''}”?`}
        description="The template is deleted from Meta in every language. Draft campaigns using it will need a new template. This can’t be undone, and the name can’t be reused for 30 days."
        confirmLabel="Delete template"
        onConfirm={async () => {
          if (!toDelete) return
          await remove.mutateAsync(toDelete.id)
          toast.success('Template deleted')
          if (selectedId === toDelete.id) setSheetOpen(false)
          setToDelete(null)
        }}
      />
    </div>
  )
}

export default function TemplatesPage() {
  const { whatsapp } = useWorkspace()
  const icon = useAnimatedIcon()
  return (
    <>
      <PageHeader
        title="Templates"
        description="Meta-approved message templates you can broadcast in campaigns and automations."
        actions={
          whatsapp.isConnected ? (
            <>
              <SyncButton />
              <Button asChild {...icon.handlers}>
                <Link to="/templates/new">
                  <PlusIcon ref={icon.ref} size={16} className="flex items-center" /> New template
                </Link>
              </Button>
            </>
          ) : null
        }
      />
      <ConnectionGate feature="sync and create message templates">
        <TemplatesContent />
      </ConnectionGate>
    </>
  )
}
