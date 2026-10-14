/**
 * lucide-animated icons (installed via `npx shadcn@latest add @lucide-animated/<name> -p src/components/animated-icons`).
 *
 * Each icon animates on its own hover. To animate when a *parent* is hovered
 * (nav items, buttons), pass a ref and use `useAnimatedIcon()`:
 *
 *   const icon = useAnimatedIcon()
 *   <Button {...icon.handlers}><PlusIcon ref={icon.ref} size={16} /> New</Button>
 */
import { useCallback, useMemo, useRef, type ForwardRefExoticComponent, type HTMLAttributes, type RefAttributes } from 'react'

export { CheckCheckIcon } from './check-check'
export { FileTextIcon } from './file-text'
export { HomeIcon } from './home'
export { LayoutGridIcon } from './layout-grid'
export { LinkIcon } from './link'
export { LogoutIcon } from './logout'
export { MenuIcon } from './menu'
export { MessageCircleMoreIcon } from './message-circle-more'
export { MoonIcon } from './moon'
export { PlusIcon } from './plus'
export { RefreshCWIcon } from './refresh-cw'
export { RocketIcon } from './rocket'
export { SendIcon } from './send'
export { SettingsIcon } from './settings'
export { SparklesIcon } from './sparkles'
export { SunIcon } from './sun'
export { SunMoonIcon } from './sun-moon'
export { UserIcon } from './user'
export { UsersIcon } from './users'
export { WorkflowIcon } from './workflow'
export { ZapIcon } from './zap'

export type AnimatedIconHandle = {
  startAnimation: () => void
  stopAnimation: () => void
}

export type AnimatedIconProps = HTMLAttributes<HTMLDivElement> & { size?: number }

export type AnimatedIconComponent = ForwardRefExoticComponent<AnimatedIconProps & RefAttributes<AnimatedIconHandle>>

/** Drive an animated icon from a parent element's hover/focus. */
export function useAnimatedIcon() {
  const ref = useRef<AnimatedIconHandle>(null)
  const start = useCallback(() => ref.current?.startAnimation(), [])
  const stop = useCallback(() => ref.current?.stopAnimation(), [])
  const handlers = useMemo(
    () => ({ onMouseEnter: start, onMouseLeave: stop, onFocus: start, onBlur: stop }),
    [start, stop],
  )
  return { ref, start, stop, handlers }
}
