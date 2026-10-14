import { useNavigate } from 'react-router'
import { CopyPlus, Eye, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/animate-ui/components/radix/dropdown-menu'
import { Button } from '@/components/ui/button'
import { getErrorMessage } from '@/lib/api'
import type { Campaign } from '@/lib/types'
import { useDuplicateCampaign } from '../useCampaigns'

export function CampaignActionsMenu({ campaign, onDelete }: { campaign: Campaign; onDelete: (c: Campaign) => void }) {
  const navigate = useNavigate()
  const duplicate = useDuplicateCampaign()

  const runDuplicate = () => {
    toast.promise(duplicate.mutateAsync(campaign), {
      loading: 'Duplicating…',
      success: (copy) => {
        navigate(`/campaigns/${copy.id}/edit`)
        return 'Draft copy created'
      },
      error: (err) => getErrorMessage(err),
    })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${campaign.name}`} onClick={(e) => e.stopPropagation()}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onSelect={() => navigate(`/campaigns/${campaign.id}`)}>
          <Eye /> Open
        </DropdownMenuItem>
        {campaign.status === 'draft' ? (
          <DropdownMenuItem onSelect={() => navigate(`/campaigns/${campaign.id}/edit`)}>
            <Pencil /> Edit draft
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onSelect={runDuplicate} disabled={duplicate.isPending}>
          <CopyPlus /> Duplicate
        </DropdownMenuItem>
        {campaign.status !== 'sending' ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete(campaign)}>
              <Trash2 /> Delete
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
