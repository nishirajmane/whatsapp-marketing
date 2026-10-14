import type { MouseEvent } from 'react'
import { Pause, Play } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { getErrorMessage } from '@/lib/api'
import type { Campaign } from '@/lib/types'
import { usePauseCampaign, useResumeCampaign } from '../useCampaigns'

/** Pause for sending/scheduled campaigns, Resume for paused ones; renders nothing otherwise. */
export function PauseResumeButton({ campaign, compact = false, className }: { campaign: Campaign; compact?: boolean; className?: string }) {
  const pause = usePauseCampaign()
  const resume = useResumeCampaign()

  const isPaused = campaign.status === 'paused'
  if (!isPaused && campaign.status !== 'sending' && campaign.status !== 'scheduled') return null

  const busy = pause.isPending || resume.isPending
  const onClick = (e: MouseEvent) => {
    e.stopPropagation()
    if (isPaused) {
      toast.promise(resume.mutateAsync(campaign), {
        loading: 'Resuming…',
        success: 'Campaign resumed',
        error: (err) => getErrorMessage(err, 'Could not resume the campaign'),
      })
    } else {
      toast.promise(pause.mutateAsync(campaign), {
        loading: 'Pausing…',
        success: 'Campaign paused — no new messages will go out until you resume',
        error: (err) => getErrorMessage(err, 'Could not pause the campaign'),
      })
    }
  }

  const label = isPaused ? 'Resume' : 'Pause'
  const Icon = isPaused ? Play : Pause

  return (
    <Button
      type="button"
      variant="outline"
      size={compact ? 'icon-sm' : 'sm'}
      onClick={onClick}
      disabled={busy}
      aria-label={`${label} ${campaign.name}`}
      className={className}
    >
      <Icon />
      {compact ? null : label}
    </Button>
  )
}
