import { LogoMark } from '@/components/brand/Logo'

/** Full-screen loading state with the brand mark (session restore, workspace load). */
export function FullPageLoader({ message }: { message?: string }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-background" role="status" aria-live="polite">
      <div className="relative">
        <span className="absolute inset-0 -m-3 animate-ping rounded-[1.4rem] bg-muted [animation-duration:1.8s]" aria-hidden />
        <LogoMark size={56} animated className="relative drop-shadow-lg" />
      </div>
      <div className="h-1 w-28 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full w-1/3 animate-[nudge-indeterminate_1.2s_ease-in-out_infinite] rounded-full bg-primary" />
      </div>
      <p className="text-sm text-muted-foreground">{message ?? 'Getting Nudge ready…'}</p>
      <style>{'@keyframes nudge-indeterminate{0%{transform:translateX(-110%)}100%{transform:translateX(320%)}}'}</style>
    </div>
  )
}
