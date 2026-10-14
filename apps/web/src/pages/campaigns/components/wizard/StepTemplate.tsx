import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, Check, FileText, Languages, RefreshCw } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { SearchInput } from '@/components/shared/SearchInput'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { templatePlaceholders, templatePreviewText } from '@/lib/templates'
import type { Template, VariableMapping } from '@/lib/types'
import { cn } from '@/lib/utils'
import { CATEGORY_INFO, languageLabel } from '@/pages/templates/useTemplates'
import type { SampleContact } from '../../useCampaigns'
import { CampaignPreview } from './CampaignPreview'
import { VariableMappingEditor } from './VariableMappingEditor'

function TemplateOption({ template, selected, onSelect }: { template: Template; selected: boolean; onSelect: () => void }) {
  const p = templatePlaceholders(template.components)
  const vars = p.body.length + p.header.length
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'relative flex w-full min-w-0 flex-col gap-1.5 rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        selected ? 'border-primary/60 bg-primary/5 ring-1 ring-primary/30' : 'hover:border-primary/30 hover:bg-accent/40',
      )}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="truncate font-mono text-sm font-medium">{template.name}</span>
        <span
          className={cn(
            'flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors',
            selected ? 'border-primary bg-primary text-primary-foreground' : 'bg-background',
          )}
          aria-hidden
        >
          {selected ? <Check className="size-3" /> : null}
        </span>
      </span>
      <span className="line-clamp-2 text-xs text-muted-foreground">{templatePreviewText(template.components, 120) || 'Media / buttons only'}</span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
        <span>{CATEGORY_INFO[template.category]?.label ?? template.category}</span>
        <span aria-hidden>·</span>
        <span className="inline-flex items-center gap-1">
          <Languages className="size-3" aria-hidden />
          {languageLabel(template.language)}
        </span>
        <span aria-hidden>·</span>
        <span>{vars ? `${vars} variable${vars === 1 ? '' : 's'}` : 'no variables'}</span>
        {p.headerNeedsMedia ? <span className="rounded bg-info/10 px-1 text-info">media header</span> : null}
      </span>
    </button>
  )
}

export function StepTemplate({
  templates,
  loading,
  templateId,
  mapping,
  onSelectTemplate,
  onMappingChange,
  attributeKeys,
  samples,
  previewContactId,
  onPreviewContactChange,
  showErrors,
}: {
  templates: Template[] | undefined
  loading: boolean
  templateId: string | null
  mapping: VariableMapping
  onSelectTemplate: (t: Template) => void
  onMappingChange: (m: VariableMapping) => void
  attributeKeys: string[]
  samples: SampleContact[] | undefined
  previewContactId: string
  onPreviewContactChange: (id: string) => void
  showErrors: boolean
}) {
  const [search, setSearch] = useState('')
  const approved = useMemo(() => (templates ?? []).filter((t) => t.status === 'APPROVED'), [templates])
  const selected = (templates ?? []).find((t) => t.id === templateId) ?? null
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return q ? approved.filter((t) => t.name.toLowerCase().includes(q) || templatePreviewText(t.components, 500).toLowerCase().includes(q)) : approved
  }, [approved, search])

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]">
      <div className="flex min-w-0 flex-col gap-6">
        <section className="rounded-xl border bg-card p-5 shadow-xs sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold tracking-tight">Choose a template</h2>
              <p className="text-sm text-muted-foreground">Only Meta-approved templates can start conversations.</p>
            </div>
            {approved.length > 4 ? <SearchInput value={search} onSearch={setSearch} placeholder="Search templates…" className="w-full sm:w-56" aria-label="Search templates" /> : null}
          </div>

          {selected && selected.status !== 'APPROVED' ? (
            <Alert className="mb-4 border-warning/30 bg-warning/6">
              <AlertTriangle className="text-warning" />
              <AlertTitle>
                “{selected.name}” is <StatusBadge kind="template" status={selected.status} size="sm" className="align-middle" />
              </AlertTitle>
              <AlertDescription>Pick an approved template to launch this campaign.</AlertDescription>
            </Alert>
          ) : null}

          {loading ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-24 rounded-lg" />
              ))}
            </div>
          ) : approved.length === 0 ? (
            <EmptyState
              variant="plain"
              size="sm"
              icon={FileText}
              title="No approved templates yet"
              description="Sync your templates from Meta or create one and wait for approval (usually minutes)."
              action={
                <>
                  <Button asChild variant="outline" size="sm">
                    <Link to="/templates">
                      <RefreshCw /> Sync templates
                    </Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link to="/templates/new">Create template</Link>
                  </Button>
                </>
              }
            />
          ) : filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No approved templates match “{search}”.</p>
          ) : (
            <div role="radiogroup" aria-label="Approved templates" className="grid max-h-[26rem] gap-2 overflow-y-auto p-0.5 sm:grid-cols-2">
              {filtered.map((t) => (
                <TemplateOption key={t.id} template={t} selected={t.id === templateId} onSelect={() => onSelectTemplate(t)} />
              ))}
            </div>
          )}
          {showErrors && !templateId ? <p className="mt-3 text-sm text-destructive">Choose a template to continue.</p> : null}
        </section>

        {selected ? (
          <section className="rounded-xl border bg-card p-5 shadow-xs sm:p-6">
            <div className="mb-4 space-y-0.5">
              <h2 className="text-base font-semibold tracking-tight">Personalise</h2>
              <p className="text-sm text-muted-foreground">
                Map each variable in <span className="font-mono">{selected.name}</span> to contact data or fixed text.
              </p>
            </div>
            <VariableMappingEditor
              template={selected}
              mapping={mapping}
              onChange={onMappingChange}
              attributeKeys={attributeKeys}
              showErrors={showErrors}
            />
          </section>
        ) : null}
      </div>

      <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start" aria-label="Message preview">
        <div className="rounded-xl border bg-card p-4 shadow-xs">
          {selected ? (
            <CampaignPreview
              template={selected}
              mapping={mapping}
              contactId={previewContactId}
              onContactChange={onPreviewContactChange}
              samples={samples}
            />
          ) : (
            <EmptyState variant="plain" size="sm" icon={FileText} title="Preview" description="Pick a template to see how it looks on WhatsApp." />
          )}
        </div>
      </aside>
    </div>
  )
}
