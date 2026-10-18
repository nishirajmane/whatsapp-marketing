import type { CSSProperties, ReactNode } from 'react'
import { Check, Clock3, MessageSquareText, OctagonX, Send, SendHorizontal, Tag } from 'lucide-react'

import { LogoMark, Wordmark } from '@/components/brand/Logo'
import { MessageTicks, type TickStatus } from '@/components/shared/MessageTicks'
import { WhatsAppBubble, WhatsAppPreview } from '@/components/shared/WhatsAppPreview'
import type { TemplateComponent } from '@/lib/types'

export type Fmt = 'landscape' | 'vertical'
export const DURATION = 21

// ───────────────────────── time helpers (every frame = f(t)) ─────────────────────────

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
const eo = (x: number) => 1 - Math.pow(1 - x, 3)
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const back = (x: number) => {
  const c1 = 1.4
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k

/** fade + rise in from `a` over `d` seconds */
function appear(t: number, a: number, d = 0.45, dy = 18): CSSProperties {
  const k = eo(prog(t, a, a + d))
  return { opacity: k, transform: `translateY(${(1 - k) * dy}px)` }
}

/** scene opacity: in over 0.35s at `a`, out over 0.25s before `b` (never overlapping the next scene) */
function sceneOpacity(t: number, a: number, b: number, fadeIn = true) {
  const i = fadeIn ? eo(prog(t, a, a + 0.35)) : 1
  const o = 1 - prog(t, b - 0.25, b)
  return Math.min(i, o)
}

const INK = '#0B0F0D'
const MUTED = '#5B615E'
const GREEN = '#25D366'
const CANVAS = '#F6F5F2'
const DARK = '#0B141A'
const MONO = '"Geist Mono Variable", ui-monospace, monospace'
const SANS = '"Geist Variable", "Nirmala UI", ui-sans-serif, system-ui, sans-serif'
const TIME = new Date(2026, 9, 17, 9, 41)

// ───────────────────────── scenes table ─────────────────────────

const S = {
  hook: [0, 2.6],
  reveal: [2.6, 5.0],
  campaigns: [5.0, 9.8],
  inbox: [9.8, 13.8],
  auto: [13.8, 18.0],
  outro: [18.0, DURATION],
} as const

type P = { t: number; L: boolean }

export function Film({ t, fmt }: { t: number; fmt: Fmt }) {
  const L = fmt === 'landscape'
  const W = L ? 1920 : 1080
  const H = L ? 1080 : 1920
  const within = (k: keyof typeof S, pad = 0) => t >= S[k][0] - pad && t < S[k][1]

  return (
    <div style={{ position: 'relative', width: W, height: H, overflow: 'hidden', background: CANVAS, fontFamily: SANS, color: INK }}>
      <PillowGrid t={t} W={W} H={H} />
      <SoftField t={t} />
      <DarkDip t={t} />

      {within('hook') && <Hook t={t} L={L} />}
      {within('reveal') && <Reveal t={t} L={L} />}
      {within('campaigns') && <Campaigns t={t} L={L} />}
      {within('inbox') && <Inbox t={t} L={L} />}
      {within('auto') && <Automations t={t} L={L} />}
      {within('outro') && <Outro t={t} L={L} />}
    </div>
  )
}

// ───────────────────────── backgrounds ─────────────────────────

/** Warm off-white canvas with soft raised squircles (nod to the reference film). */
function PillowGrid({ t, W, H }: { t: number; W: number; H: number }) {
  const size = 168
  const gap = 16
  const cols = Math.ceil(W / (size + gap)) + 2
  const rows = Math.ceil(H / (size + gap)) + 2
  const drift = Math.sin(t * 0.35) * 10
  const breathe = 1 + Math.sin(t * 0.5) * 0.008
  const cells = []
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      cells.push(
        <div
          key={`${r}-${c}`}
          style={{
            width: size,
            height: size,
            borderRadius: 40,
            background: 'linear-gradient(180deg, #FBFAF8 0%, #F1EFEB 100%)',
            boxShadow: '0 1px 2px rgb(11 15 13 / 0.035), 0 6px 16px -10px rgb(11 15 13 / 0.08), inset 0 1px 0 #fff',
          }}
        />,
      )
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div
        style={{
          position: 'absolute',
          left: -(size + gap) / 2 + drift,
          top: -(size + gap) / 2 - drift * 0.6,
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, ${size}px)`,
          gap,
          transform: `scale(${breathe})`,
        }}
      >
        {cells}
      </div>
      {/* centre glow + edge falloff keeps the middle clean for type */}
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse 60% 55% at 50% 50%, ${CANVAS} 30%, rgb(246 245 242 / 0.55) 70%, rgb(246 245 242 / 0) 100%)` }} />
    </div>
  )
}

/** Soft blurred neutral gradient field for the inbox beat (no green tint, per Nudge's rules). */
function SoftField({ t }: { t: number }) {
  const [a, b] = S.inbox
  const op = Math.min(eo(prog(t, a - 0.05, a + 0.45)), 1 - prog(t, b - 0.3, b + 0.1))
  if (op <= 0) return null
  const k = prog(t, a, b)
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: op, background: '#EEECE8' }}>
      <div style={{ position: 'absolute', inset: '-20%', filter: 'blur(90px)' }}>
        <div style={{ position: 'absolute', left: `${lerp(8, 16, k)}%`, top: '10%', width: '55%', height: '70%', borderRadius: '50%', background: '#E7D8C6' }} />
        <div style={{ position: 'absolute', right: `${lerp(4, 12, k)}%`, top: '30%', width: '50%', height: '65%', borderRadius: '50%', background: '#D9DEE6' }} />
        <div style={{ position: 'absolute', left: '35%', top: `${lerp(55, 45, k)}%`, width: '40%', height: '45%', borderRadius: '50%', background: '#F4EFE9' }} />
      </div>
    </div>
  )
}

function DarkDip({ t }: { t: number }) {
  const op = eio(prog(t, S.outro[0] - 0.2, S.outro[0] + 0.35))
  if (op <= 0) return null
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: op, background: `radial-gradient(ellipse 70% 60% at 50% 45%, #13212A 0%, ${DARK} 70%)` }} />
  )
}

function Stage({ t, range, children, push = 0.03, fadeIn = true }: { t: number; range: readonly [number, number]; children: ReactNode; push?: number; fadeIn?: boolean }) {
  const [a, b] = range
  const op = sceneOpacity(t, a, b, fadeIn)
  const s = 1 + push * eio(prog(t, a, b))
  return <div style={{ position: 'absolute', inset: 0, opacity: op, transform: `scale(${s})`, transformOrigin: '50% 50%' }}>{children}</div>
}

const center: CSSProperties = { position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }

// ───────────────────────── 1 · hook ─────────────────────────

const HOOK = 'Your customers are on WhatsApp.'

function Hook({ t, L }: P) {
  const n = Math.floor(eio(prog(t, 0.2, 1.05)) * HOOK.length)
  const typing = t < 1.05
  const caretOn = typing || Math.floor((t - 1.05) * 2.4) % 2 === 0
  const bar = (on: boolean): CSSProperties => ({
    display: 'inline-block',
    width: L ? 5 : 6,
    height: '0.95em',
    background: INK,
    verticalAlign: '-0.1em',
    margin: '0 0.12em',
    borderRadius: 2,
    opacity: on ? 1 : 0,
  })
  return (
    <Stage t={t} range={S.hook} fadeIn={false} push={0.04}>
      <div style={center}>
        <p
          style={{
            margin: 0,
            fontSize: L ? 104 : 112,
            fontWeight: 600,
            letterSpacing: '-0.05em',
            lineHeight: 1.08,
            textAlign: 'center',
            maxWidth: L ? 1700 : 900,
          }}
        >
          <span style={bar(n > 0 || Math.floor(t * 2.4) % 2 === 0)} />
          {HOOK.slice(0, n)}
          <span style={bar(caretOn && n < HOOK.length ? true : caretOn)} />
          <span style={{ visibility: 'hidden' }}>{HOOK.slice(n)}</span>
        </p>
      </div>
    </Stage>
  )
}

// ───────────────────────── 2 · reveal ─────────────────────────

function Reveal({ t, L }: P) {
  const [a] = S.reveal
  const kb = back(prog(t, a + 0.15, a + 0.6))
  const ob = eo(prog(t, a + 0.1, a + 0.4))
  const status: TickStatus = t < a + 0.95 ? 'sent' : t < a + 1.4 ? 'delivered' : 'read'
  const zoom = L ? 2.9 : 2.6
  return (
    <Stage t={t} range={S.reveal}>
      <div style={{ ...center, flexDirection: 'column', gap: L ? 70 : 90 }}>
        <div style={{ opacity: ob, transform: `scale(${lerp(0.7, 1, kb)})` }}>
          <div style={{ zoom, width: 340 }}>
            <WhatsAppBubble direction="outbound" time={TIME} status={status}>
              {HOOK}
            </WhatsAppBubble>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 }}>
          <div style={{ ...appear(t, a + 0.55), display: 'flex', alignItems: 'center', gap: 18 }}>
            <LogoMark size={L ? 68 : 84} />
            <Wordmark height={L ? 64 : 80} />
          </div>
          <p style={{ ...appear(t, a + 0.75), margin: 0, fontSize: L ? 38 : 46, color: MUTED, letterSpacing: '-0.02em' }}>
            The right message, right on time.
          </p>
        </div>
      </div>
    </Stage>
  )
}

// ───────────────────────── 3 · campaigns ─────────────────────────

const PASTRY = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="764" height="400" viewBox="0 0 764 400">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7E3C4"/><stop offset="1" stop-color="#E9B884"/></linearGradient></defs>
<rect width="764" height="400" fill="url(#g)"/>
<circle cx="600" cy="90" r="120" fill="#fff" opacity="0.18"/><circle cx="130" cy="330" r="150" fill="#fff" opacity="0.12"/>
<text x="382" y="215" font-size="170" text-anchor="middle" dominant-baseline="middle" font-family="Segoe UI Emoji">🥐</text>
<text x="40" y="364" font-size="34" font-weight="600" fill="#5A3A1C" font-family="Segoe UI, sans-serif">Saturday tasting · 11 am</text>
</svg>`)}`

const TEMPLATE: TemplateComponent[] = [
  { type: 'HEADER', format: 'IMAGE' },
  { type: 'BODY', text: 'Hi {{1}}, your Saturday tasting is confirmed. Want to add a pastry box?' },
  { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'Yes, add one' }, { type: 'QUICK_REPLY', text: 'No thanks' }] },
] as TemplateComponent[]

function Annot({ t, at, out, label, side, style, size = 21 }: { t: number; at: number; out: number; label: string; side: 'left' | 'right' | 'up' | 'down'; style: CSSProperties; size?: number }) {
  const k = eo(prog(t, at, at + 0.4))
  const o = 1 - prog(t, out, out + 0.3)
  const horiz = side === 'left' || side === 'right'
  const line = (
    <span
      style={{
        display: 'block',
        background: 'rgb(11 15 13 / 0.25)',
        width: horiz ? 70 * k : 1.5,
        height: horiz ? 1.5 : 50 * k,
      }}
    />
  )
  const dot = <span style={{ width: 9, height: 9, borderRadius: 9, background: INK, flexShrink: 0 }} />
  const text = (
    <span style={{ fontFamily: MONO, fontSize: size, letterSpacing: '0.06em', color: '#2E3330', whiteSpace: 'nowrap', fontWeight: 500 }}>{label}</span>
  )
  const dir = side === 'left' ? 'row' : side === 'right' ? 'row-reverse' : side === 'up' ? 'column' : 'column-reverse'
  return (
    <div
      style={{
        position: 'absolute',
        display: 'flex',
        flexDirection: dir,
        alignItems: 'center',
        gap: 12,
        opacity: Math.min(k, o),
        ...style,
      }}
    >
      {text}
      {dot}
      {line}
    </div>
  )
}

const FUNNEL = [
  { label: 'Sent', v: 1240 },
  { label: 'Delivered', v: 1198 },
  { label: 'Read', v: 1032 },
  { label: 'Replied', v: 214 },
]

function Campaigns({ t, L }: P) {
  const [a] = S.campaigns
  const status: TickStatus = t < a + 2.0 ? 'sent' : t < a + 2.5 ? 'delivered' : 'read'
  const shift = eio(prog(t, a + 2.75, a + 3.35))
  const zoom = L ? 1.42 : 1.75
  const annOut = a + 2.7
  // phone position
  const phone: CSSProperties = L
    ? { position: 'absolute', left: '50%', top: '50%', transform: `translate(calc(-50% - ${shift * 330}px), -50%)` }
    : { position: 'absolute', left: '50%', top: '50%', transform: `translate(-50%, calc(-50% - ${shift * 330}px))` }
  const counting = eo(prog(t, a + 3.2, a + 4.1))

  return (
    <Stage t={t} range={S.campaigns} push={0.025}>
      <div style={phone}>
        <div style={{ zoom, width: 340 }}>
          <WhatsAppPreview components={TEMPLATE} bodyValues={['Priya']} headerMediaUrl={PASTRY} businessName="Crumb & Co." time={TIME} status={status} />
        </div>
      </div>

      {L ? (
        <>
          <Annot t={t} at={a + 0.6} out={annOut} side="left" label="{{1}} → PRIYA" style={{ right: 1920 / 2 + 270, top: 330 }} />
          <Annot t={t} at={a + 0.85} out={annOut} side="right" label="HEADER IMAGE" style={{ left: 1920 / 2 + 270, top: 290 }} />
          <Annot t={t} at={a + 1.1} out={annOut} side="left" label="250 / DAY · WARM-UP" style={{ right: 1920 / 2 + 270, top: 690 }} />
          <Annot t={t} at={a + 1.35} out={annOut} side="right" label="SKIPS ALREADY MESSAGED" style={{ left: 1920 / 2 + 270, top: 740 }} />
        </>
      ) : (
        <>
          <Annot t={t} at={a + 0.6} out={annOut} side="up" size={27} label="{{1}} → PRIYA" style={{ left: 120, top: 170 }} />
          <Annot t={t} at={a + 0.85} out={annOut} side="up" size={27} label="HEADER IMAGE" style={{ right: 120, top: 250 }} />
          <Annot t={t} at={a + 1.1} out={annOut} side="down" size={27} label="250 / DAY · WARM-UP" style={{ left: 100, bottom: 230 }} />
          <Annot t={t} at={a + 1.35} out={annOut} side="down" size={27} label="SKIPS ALREADY MESSAGED" style={{ right: 60, bottom: 150 }} />
        </>
      )}

      {/* funnel card */}
      <div
        style={{
          position: 'absolute',
          ...(L ? { left: 1920 / 2 + 20, top: '50%', width: 640, marginTop: -230 } : { left: 90, right: 90, bottom: 150 }),
          ...appear(t, a + 3.0, 0.5, 30),
        }}
      >
        <div style={{ background: '#fff', borderRadius: 32, padding: L ? '40px 44px' : '44px 48px', boxShadow: '0 32px 64px -16px rgb(11 15 13 / 0.18), 0 0 0 1px rgb(11 15 13 / 0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 30 }}>
            <span style={{ fontSize: 34, fontWeight: 600, letterSpacing: '-0.03em' }}>Saturday tasting</span>
            <span style={{ fontFamily: MONO, fontSize: 17, letterSpacing: '0.06em', color: MUTED }}>ILLUSTRATIVE DATA</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            {FUNNEL.map((f, i) => {
              const k = eo(prog(t, a + 3.2 + i * 0.15, a + 4.0 + i * 0.15))
              const v = Math.round(f.v * k)
              return (
                <div key={f.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, marginBottom: 10 }}>
                    <span style={{ color: MUTED, display: 'flex', alignItems: 'center', gap: 10 }}>
                      {f.label}
                      {f.label === 'Read' ? <MessageTicks status="read" size={24} /> : null}
                    </span>
                    <span style={{ fontFamily: MONO, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{v.toLocaleString('en-IN')}</span>
                  </div>
                  <div style={{ height: 12, borderRadius: 12, background: '#F0EFEC' }}>
                    <div style={{ height: '100%', borderRadius: 12, width: `${(f.v / 1240) * 100 * counting}%`, background: i === 3 ? INK : GREEN }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </Stage>
  )
}

// ───────────────────────── 4 · inbox ─────────────────────────

const REPLY = 'Done! See you Saturday 🙌'

function Avatar({ name, size = 52, tone = '#E9E6E1' }: { name: string; size?: number; tone?: string }) {
  return (
    <span style={{ width: size, height: size, borderRadius: size, background: tone, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: size * 0.4, color: INK, flexShrink: 0 }}>
      {name[0]}
    </span>
  )
}

function Inbox({ t, L }: P) {
  const [a] = S.inbox
  const inK = back(prog(t, a + 0.75, a + 1.15))
  const typed = Math.floor(prog(t, a + 1.45, a + 2.35) * REPLY.length)
  const sentAt = a + 2.55
  const sent = t >= sentAt
  const press = t > sentAt - 0.12 && t < sentAt + 0.1 ? 0.88 : 1
  const outK = eo(prog(t, sentAt, sentAt + 0.4))
  const replyStatus: TickStatus = t < sentAt + 0.45 ? 'sent' : t < sentAt + 0.85 ? 'delivered' : 'read'
  const unread = t < a + 0.75 ? 0 : 1
  const cardW = L ? 1300 : 940
  const cardH = L ? 780 : 1240

  const list = [
    { n: 'Priya', m: t < a + 0.75 ? 'Saturday tasting…' : 'Yes please! 2 croissants 🥐', time: '9:42', unread: unread && !sent },
    { n: 'Arjun', m: 'Is the shop open on Sunday?', time: '9:20' },
    { n: 'Meera', m: 'Thank you! 🙏', time: 'Yesterday' },
    { n: 'Kabir', m: 'Can I pay on delivery?', time: 'Yesterday' },
  ]

  return (
    <Stage t={t} range={S.inbox} push={0.02}>
      <div style={center}>
        <div style={{ ...appear(t, a + 0.1, 0.55, 40), width: cardW, height: cardH, background: '#fff', borderRadius: 36, overflow: 'hidden', display: 'flex', boxShadow: '0 40px 90px -24px rgb(11 15 13 / 0.25), 0 0 0 1px rgb(11 15 13 / 0.05)' }}>
          {L && (
            <div style={{ width: 400, borderRight: '1px solid rgb(11 15 13 / 0.08)', padding: '30px 0', flexShrink: 0 }}>
              <div style={{ padding: '0 30px 22px', fontSize: 34, fontWeight: 600, letterSpacing: '-0.03em' }}>Inbox</div>
              {list.map((c, i) => (
                <div key={c.n} style={{ display: 'flex', gap: 16, alignItems: 'center', padding: '18px 30px', background: i === 0 ? '#F5F5F3' : undefined }}>
                  <Avatar name={c.n} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 22 }}>
                      <span style={{ fontWeight: 600 }}>{c.n}</span>
                      <span style={{ fontSize: 16, color: MUTED, fontFamily: MONO }}>{c.time}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 19, color: MUTED, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.m}</span>
                      {c.unread ? <span style={{ width: 22, height: 22, borderRadius: 22, background: GREEN, fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transform: `scale(${inK})` }}>1</span> : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            {/* thread header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, padding: L ? '24px 32px' : '32px 40px', borderBottom: '1px solid rgb(11 15 13 / 0.08)' }}>
              <Avatar name="Priya" size={L ? 56 : 72} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: L ? 26 : 34, fontWeight: 600 }}>Priya</div>
                <div style={{ fontSize: L ? 18 : 24, color: MUTED }}>Customer · opted in</div>
              </div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: L ? '10px 18px' : '12px 22px', borderRadius: 999, background: '#F5F5F3', fontSize: L ? 18 : 24, fontWeight: 500 }}>
                <span style={{ width: 10, height: 10, borderRadius: 10, background: GREEN }} />
                24h window open
              </span>
            </div>

            {/* thread */}
            <div style={{ flex: 1, background: '#EFEAE2', padding: L ? '26px 36px' : '36px 40px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', overflow: 'hidden' }}>
              <div style={{ zoom: L ? 1.95 : 2.55, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <WhatsAppBubble direction="outbound" time={TIME} status="read">
                  Hi Priya, your Saturday tasting is confirmed. Want to add a pastry box?
                </WhatsAppBubble>
                <div style={{ opacity: clamp(inK), transform: `scale(${lerp(0.85, 1, clamp(inK, 0, 1.2))})`, transformOrigin: 'left bottom' }}>
                  <WhatsAppBubble direction="inbound" time={new Date(2026, 9, 17, 9, 42)}>
                    Yes please! 2 croissants 🥐
                  </WhatsAppBubble>
                </div>
                {sent && (
                  <div style={{ opacity: outK, transform: `translateY(${(1 - outK) * 14}px)` }}>
                    <WhatsAppBubble direction="outbound" time={new Date(2026, 9, 17, 9, 43)} status={replyStatus}>
                      {REPLY}
                    </WhatsAppBubble>
                  </div>
                )}
              </div>
            </div>

            {/* composer */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: L ? '20px 28px' : '28px 36px', borderTop: '1px solid rgb(11 15 13 / 0.08)' }}>
              <div style={{ flex: 1, minHeight: L ? 60 : 80, borderRadius: 999, background: '#F5F5F3', display: 'flex', alignItems: 'center', padding: '0 28px', fontSize: L ? 22 : 30 }}>
                {sent || typed === 0 ? (
                  <span style={{ color: '#9AA09D' }}>Type a reply…</span>
                ) : (
                  <span>
                    {REPLY.slice(0, typed)}
                    <span style={{ display: 'inline-block', width: 2.5, height: '1.1em', background: INK, verticalAlign: '-0.2em', marginLeft: 2 }} />
                  </span>
                )}
              </div>
              <span style={{ width: L ? 60 : 80, height: L ? 60 : 80, borderRadius: 99, background: GREEN, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${press})`, flexShrink: 0 }}>
                <SendHorizontal size={L ? 26 : 34} color={INK} strokeWidth={2.2} />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* one spec label, reference-style */}
      <Annot
        t={t}
        at={a + 0.9}
        out={S.inbox[1]}
        side={L ? 'up' : 'down'}
        label="REALTIME · READ TICKS"
        style={L ? { left: (1920 - cardW) / 2 + 30, top: (1080 - cardH) / 2 - 92 } : { left: 70, bottom: 60 }}
      />
    </Stage>
  )
}

// ───────────────────────── 5 · automations (en → hi) ─────────────────────────

const STEPS = [
  { icon: MessageSquareText, en: 'A word they type', hi: 'कोई शब्द लिखे', chipEn: 'PRICE', chipHi: 'PRICE', trigger: true },
  { icon: Send, en: 'Approved message', hi: 'मंज़ूर किया हुआ मैसेज', chipEn: 'Price list', chipHi: 'Price list' },
  { icon: Clock3, en: 'Wait', hi: 'रुकें', chipEn: '1 day', chipHi: '1 दिन' },
  { icon: Tag, en: 'Add or remove a tag', hi: 'टैग लगाएं या हटाएं', chipEn: 'interested', chipHi: 'interested' },
  { icon: OctagonX, en: 'Stop', hi: 'रुक जाएं' },
]

const CHECKS = ['Business hours only', 'Cooldown · 24 hours', 'Who got it · run history']

function Swap({ t, at, a, b }: { t: number; at: number; a: string; b: string }) {
  // staggered: old label fully leaves before the new one arrives (no double exposure)
  const ko = eio(prog(t, at, at + 0.16))
  const ki = eo(prog(t, at + 0.18, at + 0.4))
  return (
    <span style={{ position: 'relative', display: 'inline-block', whiteSpace: 'nowrap' }}>
      <span style={{ display: 'inline-block', opacity: 1 - ko, transform: `translateY(${-ko * 12}px)` }}>{a}</span>
      <span style={{ position: 'absolute', left: 0, top: 0, opacity: ki, transform: `translateY(${(1 - ki) * 12}px)` }}>{b}</span>
    </span>
  )
}

function Automations({ t, L }: P) {
  const [a] = S.auto
  const hiAt = a + 2.8
  const knob = eio(prog(t, hiAt - 0.1, hiAt + 0.25))
  const flowW = L ? 820 : 900
  const fs = L ? 28 : 34

  return (
    <Stage t={t} range={S.auto} push={0.025}>
      <div style={{ position: 'absolute', ...(L ? { left: 300, top: 120 } : { left: 90, top: 330 }), width: flowW }}>
        <div style={{ ...appear(t, a + 0.1, 0.5, 30), background: '#fff', borderRadius: 36, padding: L ? '36px 40px' : '44px 48px', boxShadow: '0 40px 90px -24px rgb(11 15 13 / 0.2), 0 0 0 1px rgb(11 15 13 / 0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 30 }}>
            <span style={{ fontSize: L ? 34 : 40, fontWeight: 600, letterSpacing: '-0.03em' }}>
              <Swap t={t} at={hiAt} a="Automatic messages" b="अपने आप जाने वाले मैसेज" />
            </span>
            {/* language toggle */}
            <span style={{ position: 'relative', display: 'inline-flex', borderRadius: 999, background: '#F0EFEC', padding: 5, fontSize: L ? 19 : 24, fontWeight: 600 }}>
              <span style={{ position: 'absolute', top: 5, bottom: 5, left: 5, width: L ? 64 : 80, borderRadius: 999, background: INK, transform: `translateX(${knob * (L ? 64 : 80)}px)` }} />
              {['EN', 'हिं'].map((l, i) => (
                <span key={l} style={{ position: 'relative', width: L ? 64 : 80, textAlign: 'center', padding: '8px 0', color: (i === 0 ? knob < 0.5 : knob >= 0.5) ? '#fff' : MUTED }}>
                  {l}
                </span>
              ))}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {STEPS.map((s, i) => {
              const Icon = s.icon
              return (
                <div key={s.en} style={appear(t, a + 0.35 + i * 0.16, 0.4, 22)}>
                  {i > 0 && <div style={{ width: 2, height: L ? 18 : 24, background: 'rgb(11 15 13 / 0.12)', marginLeft: L ? 31 : 37 }} />}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 22, padding: L ? '14px 18px 14px 0' : '18px 18px 18px 0' }}>
                    <span style={{ width: L ? 64 : 76, height: L ? 64 : 76, borderRadius: 20, background: s.trigger ? GREEN : '#F0EFEC', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Icon size={L ? 28 : 34} color={INK} strokeWidth={2} />
                    </span>
                    <span style={{ flex: 1, fontSize: fs, fontWeight: 500, letterSpacing: '-0.015em' }}>
                      <Swap t={t} at={hiAt + i * 0.05} a={s.en} b={s.hi} />
                    </span>
                    {s.chipEn ? (
                      <span style={{ fontFamily: s.chipEn === 'PRICE' ? MONO : SANS, fontSize: L ? 21 : 26, padding: L ? '8px 16px' : '10px 20px', borderRadius: 12, background: '#F5F5F3', border: '1px solid rgb(11 15 13 / 0.08)', fontWeight: 500 }}>
                        <Swap t={t} at={hiAt + i * 0.05} a={s.chipEn} b={s.chipHi!} />
                      </span>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* checklist popover */}
      <div style={{ position: 'absolute', ...(L ? { left: 1180, top: 330, width: 470 } : { left: 150, right: 150, top: 1240 }), ...appear(t, a + 0.9, 0.45, 26) }}>
        <div style={{ background: '#fff', borderRadius: 28, padding: L ? '30px 32px' : '36px 40px', boxShadow: '0 30px 70px -20px rgb(11 15 13 / 0.22), 0 0 0 1px rgb(11 15 13 / 0.05)' }}>
          <div style={{ fontFamily: MONO, fontSize: L ? 17 : 21, letterSpacing: '0.06em', color: MUTED, marginBottom: 20 }}>TIMING AND HOURS</div>
          {CHECKS.map((c, i) => {
            const at = a + 1.15 + i * 0.4
            const done = eo(prog(t, at, at + 0.25))
            const spin = (t * 360 * 1.4) % 360
            return (
              <div key={c} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '11px 0', fontSize: L ? 24 : 30, color: done > 0.5 ? INK : MUTED }}>
                <span style={{ position: 'relative', width: L ? 32 : 40, height: L ? 32 : 40, flexShrink: 0 }}>
                  <span style={{ position: 'absolute', inset: 0, borderRadius: 99, border: '2.5px solid rgb(11 15 13 / 0.12)', borderTopColor: INK, transform: `rotate(${spin}deg)`, opacity: 1 - done }} />
                  <span style={{ position: 'absolute', inset: 0, borderRadius: 99, background: GREEN, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${back(done)})`, opacity: done }}>
                    <Check size={L ? 18 : 24} color={INK} strokeWidth={3} />
                  </span>
                </span>
                {c}
              </div>
            )
          })}
        </div>
      </div>
    </Stage>
  )
}

// ───────────────────────── 6 · outro ─────────────────────────

const BUBBLE = 'M16 5.5c5.8 0 10.5 4.2 10.5 9.5S21.8 24.5 16 24.5c-1.4 0-2.7-.2-3.9-.7L7 26l1.4-4.3C6.8 20 5.5 17.7 5.5 15 5.5 9.7 10.2 5.5 16 5.5Z'

function Outro({ t, L }: P) {
  const [a] = S.outro
  const mk = back(prog(t, a + 0.15, a + 0.65))
  const draw = eo(prog(t, a + 0.5, a + 0.9))
  const hop = Math.sin(clamp((t - (a + 1.0)) / 0.45) * Math.PI) * 1.6
  const size = L ? 150 : 190
  return (
    <Stage t={t} range={[a, DURATION + 1]} push={0.03}>
      <div style={{ ...center, flexDirection: 'column', gap: L ? 54 : 70 }}>
        <div style={{ display: 'flex', flexDirection: L ? 'row' : 'column', alignItems: 'center', gap: L ? 34 : 30 }}>
          <svg width={size} height={size} viewBox="4 4 24 24" fill="none" style={{ opacity: clamp(mk * 1.5), transform: `scale(${lerp(0.4, 1, mk)})` }}>
            <path d={BUBBLE} fill={GREEN} />
            <g stroke="#0B0F0D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" transform={`translate(${hop} 0)`}>
              <path d="M11.4 15h8.8" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
              <path d="M16.6 11l4 4-4 4" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - clamp(draw * 1.4 - 0.4)} />
            </g>
          </svg>
          <div style={{ ...appear(t, a + 0.45, 0.5, 0), transform: `translateX(${(1 - eo(prog(t, a + 0.45, a + 0.95))) * (L ? -24 : 0)}px)`, color: '#F2F4F3' }}>
            <Wordmark height={L ? 150 : 170} />
          </div>
        </div>
        <p style={{ ...appear(t, a + 0.85), margin: 0, fontSize: L ? 46 : 44, color: '#AEB7B3', whiteSpace: 'nowrap', letterSpacing: '-0.02em', textAlign: 'center', maxWidth: L ? 1400 : 860, lineHeight: 1.25 }}>
          Everything between “hello” and “bought”.
        </p>
      </div>
    </Stage>
  )
}
