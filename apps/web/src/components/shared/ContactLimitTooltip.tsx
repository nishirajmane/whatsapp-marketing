import type { ReactNode } from 'react'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/** When `active`, wraps a (disabled) control in a focusable span with an explanatory tooltip. */
export function ContactLimitTooltip({ active, children }: { active: boolean; children: ReactNode }) {
  if (!active) return <>{children}</>
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-flex rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent>Free trial limit reached (50 contacts). Upgrade to Pro to add more.</TooltipContent>
    </Tooltip>
  )
}
