import { useNavigate } from 'react-router'
import { Check, ChevronsUpDown, LogOut, Palette, Settings, UserRound } from 'lucide-react'
import { toast } from 'sonner'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/animate-ui/components/radix/dropdown-menu'
import { ContactAvatar } from '@/components/shared/ContactAvatar'
import { useAuth } from '@/hooks/useAuth'
import { useProfile } from '@/hooks/useProfile'
import { useTheme } from '@/hooks/useTheme'
import { useWorkspace } from '@/hooks/useWorkspace'
import { cn } from '@/lib/utils'
import { THEME_OPTIONS } from './theme-options'

export type UserMenuProps = {
  /** 'sidebar' = full-width trigger with name/email (desktop sidebar footer); 'avatar' = icon trigger */
  variant?: 'sidebar' | 'avatar'
  className?: string
}

/** Profile / theme / sign-out menu. */
export function UserMenu({ variant = 'sidebar', className }: UserMenuProps) {
  const { user, signOut } = useAuth()
  const { workspace, role } = useWorkspace()
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()
  const { data: profile } = useProfile()

  const name = profile?.full_name || (user?.user_metadata?.full_name as string | undefined) || user?.email?.split('@')[0] || 'Account'
  const email = user?.email ?? ''

  const onSignOut = async () => {
    await signOut()
    toast.success('Signed out')
    navigate('/login', { replace: true })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {variant === 'sidebar' ? (
          <button
            type="button"
            className={cn(
              'flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left text-sm outline-hidden transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring data-[state=open]:bg-sidebar-accent',
              'group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0',
              className,
            )}
          >
            <ContactAvatar name={name} seed={user?.id} size="sm" className="rounded-lg" />
            <span className="min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:hidden">
              <span className="block truncate font-medium">{name}</span>
              <span className="block truncate text-xs text-muted-foreground">{workspace?.name ?? email}</span>
            </span>
            <ChevronsUpDown className="size-4 text-muted-foreground group-data-[collapsible=icon]:hidden" aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            aria-label="Account menu"
            className={cn('flex size-11 items-center justify-center rounded-full focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none', className)}
          >
            <ContactAvatar name={name} seed={user?.id} size="sm" />
          </button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={variant === 'sidebar' ? 'start' : 'end'} side={variant === 'sidebar' ? 'top' : 'bottom'} className="w-64">
        <DropdownMenuLabel className="flex items-center gap-2.5 font-normal">
          <ContactAvatar name={name} seed={user?.id} size="sm" className="rounded-lg" />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-medium">{name}</span>
            <span className="block truncate text-xs text-muted-foreground">{email}</span>
          </span>
        </DropdownMenuLabel>
        {workspace ? (
          <div className="mx-2 mb-1 flex items-center justify-between rounded-md bg-muted/60 px-2 py-1.5 text-xs">
            <span className="truncate font-medium">{workspace.name}</span>
            <span className="shrink-0 text-muted-foreground capitalize">{role}</span>
          </div>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={() => navigate('/settings?tab=profile')}>
            <UserRound /> Profile
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate('/settings')}>
            <Settings /> Settings
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <Palette className="mr-2 size-4 text-muted-foreground" /> Theme
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-36">
              {THEME_OPTIONS.map((o) => (
                <DropdownMenuItem key={o.value} onSelect={() => setTheme(o.value)}>
                  <o.icon />
                  <span className="flex-1">{o.label}</span>
                  {theme === o.value ? <Check className="size-4 text-primary-ink" /> : null}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={onSignOut}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
