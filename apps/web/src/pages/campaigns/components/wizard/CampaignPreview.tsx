import { useMemo } from 'react'
import { UserRound } from 'lucide-react'

import { WhatsAppPreview } from '@/components/shared/WhatsAppPreview'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useWorkspace } from '@/hooks/useWorkspace'
import { formatPhone } from '@/lib/phone'
import type { Template, VariableMapping } from '@/lib/types'
import { resolveVariables, SAMPLE_CONTACT, type PreviewContact } from '@/lib/variables'
import type { SampleContact } from '../../useCampaigns'
import { isHttpsUrl } from '../../wizard/wizardModel'

export const SAMPLE_ID = '__sample__'

export function previewContactFor(id: string, samples: SampleContact[] | undefined): PreviewContact {
  if (id === SAMPLE_ID) return SAMPLE_CONTACT
  return samples?.find((c) => c.id === id) ?? SAMPLE_CONTACT
}

export function CampaignPreview({
  template,
  mapping,
  contactId,
  onContactChange,
  samples,
  className,
}: {
  template: Template
  mapping: VariableMapping
  contactId: string
  onContactChange: (id: string) => void
  samples: SampleContact[] | undefined
  className?: string
}) {
  const { whatsapp } = useWorkspace()
  const contact = previewContactFor(contactId, samples)
  const resolved = useMemo(() => resolveVariables(mapping, contact, { prettyPhone: true }), [mapping, contact])

  return (
    <div className={className}>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-stretch xl:flex-row xl:items-center">
        <h3 className="text-sm font-semibold">Live preview</h3>
        <Select value={contactId} onValueChange={onContactChange}>
          <SelectTrigger className="w-full sm:w-56 lg:w-full xl:w-52" aria-label="Preview as contact">
            <UserRound className="text-muted-foreground" aria-hidden />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SAMPLE_ID}>Sample · {SAMPLE_CONTACT.name}</SelectItem>
            {samples?.length ? (
              <>
                <SelectSeparator />
                <SelectGroup>
                  <SelectLabel>Recent contacts</SelectLabel>
                  {samples.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name || formatPhone(c.phone)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </>
            ) : null}
          </SelectContent>
        </Select>
      </div>
      <div className="rounded-2xl bg-muted/40 p-3 sm:p-4">
        <WhatsAppPreview
          components={template.components}
          bodyValues={resolved.body}
          headerValues={resolved.header}
          headerMediaUrl={isHttpsUrl(resolved.headerMedia?.url) ? resolved.headerMedia!.url : null}
          documentName={resolved.headerMedia?.filename}
          businessName={whatsapp.account?.verified_name}
          useExamples={false}
        />
      </div>
    </div>
  )
}
