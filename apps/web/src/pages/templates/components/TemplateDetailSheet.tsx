import type { ReactNode } from 'react'
import { AlertCircle, Braces, Rocket, Trash2 } from 'lucide-react'

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/animate-ui/components/radix/accordion'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/animate-ui/components/radix/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/animate-ui/components/radix/tooltip'
import { CopyButton } from '@/components/shared/CopyButton'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { WhatsAppPreview } from '@/components/shared/WhatsAppPreview'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { useWorkspace } from '@/hooks/useWorkspace'
import { formatDateTime, formatRelativeLong } from '@/lib/format'
import { templatePlaceholders } from '@/lib/templates'
import type { Template } from '@/lib/types'
import { CATEGORY_INFO, languageLabel } from '../useTemplates'

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1 rounded-lg border bg-background/60 p-3">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-sm font-medium">{children}</dd>
    </div>
  )
}

export function TemplateDetailSheet({
  template,
  open,
  onOpenChange,
  onUse,
  onDelete,
  canDelete,
}: {
  template: Template | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onUse: (t: Template) => void
  onDelete: (t: Template) => void
  canDelete: boolean
}) {
  const isMobile = useIsMobile()
  const { whatsapp } = useWorkspace()
  const json = template ? JSON.stringify(template.components, null, 2) : ''
  const placeholders = template ? templatePlaceholders(template.components) : null
  const varCount = placeholders ? placeholders.body.length + placeholders.header.length : 0
  const approved = template?.status === 'APPROVED'

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? 'bottom' : 'right'}
        className={isMobile ? 'h-[92dvh] gap-0 rounded-t-2xl' : 'w-full gap-0 sm:max-w-xl'}
      >
        {template ? (
          <>
            <SheetHeader className="border-b px-5 py-4 pr-12">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle className="truncate font-mono text-base">{template.name}</SheetTitle>
                <StatusBadge kind="template" status={template.status} size="sm" />
              </div>
              <SheetDescription>
                {CATEGORY_INFO[template.category]?.label ?? template.category} · {languageLabel(template.language)} ·{' '}
                {varCount === 0 ? 'no variables' : `${varCount} variable${varCount === 1 ? '' : 's'}`}
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              {template.status === 'REJECTED' ? (
                <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
                  <AlertCircle />
                  <AlertTitle>Rejected by Meta</AlertTitle>
                  <AlertDescription>
                    {template.rejected_reason
                      ? `Reason: ${template.rejected_reason.replace(/_/g, ' ').toLowerCase()}.`
                      : 'Meta did not share a reason.'}{' '}
                    Edit the content and submit it as a new template.
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className="rounded-2xl bg-muted/40 p-4">
                <WhatsAppPreview components={template.components} businessName={whatsapp.account?.verified_name} />
              </div>

              <dl className="grid grid-cols-2 gap-2">
                <Detail label="Quality">
                  {template.quality_score ? (
                    <StatusBadge kind="quality" status={template.quality_score.toUpperCase()} size="sm" />
                  ) : (
                    <span className="text-muted-foreground">Not rated yet</span>
                  )}
                </Detail>
                <Detail label="Parameter format">{template.parameter_format === 'NAMED' ? 'Named' : 'Positional'}</Detail>
                <Detail label="Last synced">
                  <span title={formatDateTime(template.synced_at)}>{template.synced_at ? formatRelativeLong(template.synced_at) : '—'}</span>
                </Detail>
                <Detail label="Meta template ID">
                  <span className="flex items-center justify-between gap-1">
                    <code className="truncate font-mono text-[13px]">{template.meta_template_id ?? '—'}</code>
                    {template.meta_template_id ? (
                      <CopyButton value={template.meta_template_id} variant="ghost" size="icon-sm" aria-label="Copy Meta template ID" />
                    ) : null}
                  </span>
                </Detail>
              </dl>

              <Accordion type="single" collapsible className="rounded-lg border">
                <AccordionItem value="raw" className="border-b-0">
                  <AccordionTrigger className="px-3 py-3 text-sm hover:no-underline">
                    <span className="flex items-center gap-2">
                      <Braces className="size-4 text-muted-foreground" aria-hidden /> Raw components (JSON)
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="px-3 pb-3">
                    <div className="relative">
                      <CopyButton value={json} variant="outline" size="icon-sm" className="absolute top-2 right-2" aria-label="Copy JSON" />
                      <pre className="max-h-80 overflow-auto rounded-md bg-muted/60 p-3 pr-12 font-mono text-[12px] leading-relaxed">{json}</pre>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>

            <SheetFooter className="flex-row gap-2 border-t bg-muted/30 px-5 py-3 pb-safe">
              {canDelete ? (
                <Button variant="destructive" onClick={() => onDelete(template)}>
                  <Trash2 /> Delete
                </Button>
              ) : null}
              <div className="flex-1" />
              {approved ? (
                <Button onClick={() => onUse(template)}>
                  <Rocket /> Use in campaign
                </Button>
              ) : (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span tabIndex={0} className="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                      <Button disabled>
                        <Rocket /> Use in campaign
                      </Button>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>Only approved templates can be sent</TooltipContent>
                </Tooltip>
              )}
            </SheetFooter>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
