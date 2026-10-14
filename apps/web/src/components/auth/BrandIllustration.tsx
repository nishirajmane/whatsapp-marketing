import { useEffect, useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { BadgeCheck, CalendarClock, ExternalLink, Reply, TrendingUp } from 'lucide-react'

import { cn } from '@/lib/utils'

const LOOP_MS = 9000

function Ticks({ read }: { read: boolean }) {
  return (
    <svg viewBox="0 0 18 12" className={cn('h-2.5 w-4 transition-colors duration-500', read ? 'text-[#53BDEB]' : 'text-white/50')} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M1.5 6.5 4.6 9.6 11 2.6" />
      <path d="M7.4 8.6 8.6 9.6 15 2.6" />
    </svg>
  )
}

function Appear({ delay, children, className, from = 'bottom' }: { delay: number; children: ReactNode; className?: string; from?: 'bottom' | 'left' | 'right' }) {
  const offset = from === 'bottom' ? { y: 14 } : from === 'left' ? { x: -14 } : { x: 14 }
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, ...offset }}
      animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
      transition={{ delay, type: 'spring', stiffness: 260, damping: 24 }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

function TypingDots({ delay, until }: { delay: number; until: number }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ delay, duration: until - delay, times: [0, 0.1, 0.85, 1] }}
      className="flex w-fit items-center gap-1 rounded-2xl rounded-tl-sm bg-white/10 px-3 py-2.5"
      aria-hidden
    >
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-1.5 animate-bounce rounded-full bg-white/60" style={{ animationDelay: `${i * 120}ms` }} />
      ))}
    </motion.div>
  )
}

/** One run of the conversation animation. Remounted on a loop via `key`. */
function Conversation() {
  const [read, setRead] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setRead(true), 2600)
    return () => clearTimeout(t)
  }, [])

  return (
    <div className="flex flex-col gap-2.5">
      <Appear delay={0.2} from="right" className="ml-auto w-[86%]">
        <div className="overflow-hidden rounded-2xl rounded-tr-sm bg-[#005C4B] text-white shadow-lg ring-1 ring-white/10">
          <div className="relative h-20 bg-[#25D366]">
            <span className="absolute bottom-2 left-2.5 rounded-md bg-[#0B0F0D] px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase">
              Autumn blend · 20% off
            </span>
          </div>
          <div className="px-3 pt-2 pb-1.5 text-[12.5px] leading-snug">
            Hi <span className="font-semibold">Priya</span> 👋 your favourite roast is back. Use code <span className="rounded bg-white/15 px-1 font-mono text-[11px]">NUDGE20</span> before Sunday.
            <span className="mt-1 flex items-center justify-end gap-1 text-[10px] text-white/60">
              10:24 <Ticks read={read} />
            </span>
          </div>
          <div className="flex items-center justify-center gap-1.5 border-t border-white/10 py-1.5 text-[12px] font-semibold text-[#53BDEB]">
            <ExternalLink className="size-3" aria-hidden /> Order now
          </div>
          <div className="flex items-center justify-center gap-1.5 border-t border-white/10 py-1.5 text-[12px] font-semibold text-[#53BDEB]">
            <Reply className="size-3" aria-hidden /> Remind me Saturday
          </div>
        </div>
      </Appear>

      <TypingDots delay={2.9} until={4.1} />

      <Appear delay={4.1} from="left" className="w-fit max-w-[78%]">
        <div className="rounded-2xl rounded-tl-sm bg-white/10 px-3 py-2 text-[12.5px] text-white/90 shadow-md ring-1 ring-white/10">
          Yes please! Two bags — can I pick up at 5? ☕
          <span className="mt-0.5 block text-right text-[10px] text-white/45">10:26</span>
        </div>
      </Appear>

      <Appear delay={5.4} from="right" className="ml-auto w-fit max-w-[78%]">
        <div className="rounded-2xl rounded-tr-sm bg-[#005C4B] px-3 py-2 text-[12.5px] text-white shadow-md ring-1 ring-white/10">
          Done — they’ll be warm and waiting ✨
          <span className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-white/60">
            10:26 <Ticks read />
          </span>
        </div>
      </Appear>

    </div>
  )
}

function useLoopKey(enabled: boolean) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!enabled) return
    const t = setInterval(() => setN((x) => x + 1), LOOP_MS)
    return () => clearInterval(t)
  }, [enabled])
  return n
}

/**
 * Auth-page brand illustration: an animated campaign conversation with delivery ticks
 * and floating stat chips. Pure JSX/SVG, loops every 9s (static when reduced motion).
 */
export function BrandIllustration({ className }: { className?: string }) {
  const reduced = useReducedMotion()
  const loop = useLoopKey(!reduced)

  return (
    <div className={cn('relative mx-auto w-full max-w-[380px]', className)} aria-hidden>
      {/* chat card */}
      <div className="relative rounded-[1.75rem] border border-white/10 bg-[#111B21] p-3 shadow-2xl ring-1 ring-black/20 backdrop-blur-xl">
        <div className="mb-3 flex items-center gap-2.5 rounded-2xl bg-white/5 px-3 py-2">
          <span className="flex size-8 items-center justify-center rounded-full bg-[#25D366] text-xs font-bold text-[#0B0F0D]">L</span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="flex items-center gap-1 text-[13px] font-semibold text-white">
              Lumen Coffee <BadgeCheck className="size-3.5 fill-sky-500 text-[#111B21]" />
            </p>
            <p className="text-[11px] text-white/60">Business account</p>
          </div>
        </div>
        <div className="min-h-[268px] px-1">
          <Conversation key={loop} />
        </div>
      </div>

      {/* floating KPI: delivered */}
      <motion.div
        key={`d-${loop}`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.6, duration: 0.5 }}
        className="absolute top-[5.25rem] -left-6 hidden w-36 sm:block rounded-2xl border border-black/5 bg-white p-3 text-[#0B0F0D] shadow-xl sm:-left-14"
      >
        <p className="text-[10px] font-medium tracking-wide text-[#5B615E] uppercase">Delivered</p>
        <p className="font-numeric text-xl font-semibold">98.4%</p>
        <div className="mt-1.5 flex h-7 items-end gap-1">
          {[40, 58, 50, 72, 66, 88, 96].map((h, i) => (
            <motion.span
              key={i}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: 1.8 + i * 0.07, type: 'spring', stiffness: 200, damping: 20 }}
              style={{ height: `${h}%` }}
              className="flex-1 origin-bottom rounded-sm bg-[#25D366]"
            />
          ))}
        </div>
      </motion.div>

      {/* floating KPI: read rate ring */}
      <motion.div
        key={`r-${loop}`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 3.1, duration: 0.5 }}
        className="absolute right-4 -bottom-5 flex sm:bottom-24 items-center gap-2.5 rounded-2xl border border-black/5 bg-white p-2.5 pr-3.5 text-[#0B0F0D] shadow-xl sm:-right-12"
      >
        <svg viewBox="0 0 36 36" className="size-10 -rotate-90">
          <circle cx="18" cy="18" r="15" fill="none" stroke="#E4E5E3" strokeWidth="4" />
          <motion.circle
            cx="18"
            cy="18"
            r="15"
            fill="none"
            stroke="#25D366"
            strokeWidth="4"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 0.87 }}
            transition={{ delay: 3.3, duration: 1.1, ease: 'easeOut' }}
          />
        </svg>
        <div className="leading-tight">
          <p className="text-[10px] font-medium tracking-wide text-[#5B615E] uppercase">Read rate</p>
          <p className="font-numeric text-lg font-semibold">87%</p>
        </div>
      </motion.div>

      {/* floating KPI: replies */}
      <motion.div
        key={`p-${loop}`}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 4.6, type: 'spring', stiffness: 260, damping: 18 }}
        className="absolute -bottom-5 left-6 flex items-center gap-2 rounded-full bg-[#25D366] px-3 py-1.5 text-[12px] font-semibold text-[#0B0F0D] shadow-lg"
      >
        <TrendingUp className="size-3.5" /> +312 replies today
      </motion.div>

      {/* floating chip: scheduled — "right on time" */}
      <motion.div
        key={`s-${loop}`}
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.9, type: 'spring', stiffness: 240, damping: 20 }}
        className="absolute -top-4 right-4 flex items-center gap-1.5 rounded-full border border-white/15 bg-[#1F2C34] px-3 py-1.5 text-[11.5px] font-medium text-white shadow-lg sm:-right-6"
      >
        <CalendarClock className="size-3.5 text-[#25D366]" /> Scheduled · 6:30 PM
      </motion.div>
    </div>
  )
}
