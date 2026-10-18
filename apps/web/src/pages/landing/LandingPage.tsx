import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router'

import { useAuth } from '@/hooks/useAuth'

import './landing.css'

const TITLE = 'Nudge — WhatsApp marketing that gets replies'
const DESCRIPTION =
  'Nudge is the WhatsApp marketing platform for teams that care about timing, consent and conversation: campaigns, a shared inbox and automations in one calm workspace.'

/** CSS custom property set inline (e.g. --d, --i used by the design's animations). */
/** Launch video for the hero. Autoplays muted; shows the poster only for reduced motion. */
function HeroVideo() {
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [muted, setMuted] = useState(true)
  const videoRef = useRef<HTMLVideoElement>(null)

  const toggleSound = () => {
    const next = !muted
    setMuted(next)
    if (videoRef.current) videoRef.current.muted = next
  }

  return (
    <figure className="hero-video up d4">
      <div className="hero-video-frame">
        {reduceMotion ? (
          <img src="/media/nudge-hero.jpg" alt="Nudge launch video preview" width={1920} height={1080} />
        ) : (
          <video
            ref={videoRef}
            src="/media/nudge-hero.mp4"
            poster="/media/nudge-hero.jpg"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-label="Nudge launch video"
          />
        )}
        {reduceMotion ? null : (
          <button type="button" className="hero-video-sound" onClick={toggleSound} aria-pressed={!muted}>
            {muted ? 'Sound off · tap for sound' : 'Sound on · tap to mute'}
          </button>
        )}
      </div>
    </figure>
  )
}

function cssVar(name: `--${string}`, value: string): CSSProperties {
  return { [name]: value } as CSSProperties
}

const STRIP_ITEMS = [
  'Order updates',
  'Cart recovery',
  'Product launches',
  'Appointment reminders',
  'Win-back offers',
  'Feedback requests',
]

const SIDEBAR_ITEMS: { label: string; on?: boolean; badge?: string }[] = [
  { label: 'Dashboard', on: true },
  { label: 'Inbox', badge: '3' },
  { label: 'Contacts' },
  { label: 'Campaigns' },
  { label: 'Templates' },
  { label: 'Automations' },
]

const KPIS = [
  { label: 'Messages sent', cls: 'c24', value: '.8k', delta: '+12.4%' },
  { label: 'Delivered', cls: 'c97', value: '.2%', delta: '+0.8%' },
  { label: 'Read rate', cls: 'c68', value: '.4%', delta: '+4.1%' },
  { label: 'Replies', cls: 'c3', value: '.2k', delta: '+18.9%' },
]

const CAMPAIGNS = [
  { name: 'Saturday tasting', pct: 82 },
  { name: 'Spring restock', pct: 100 },
  { name: 'Cart reminder · A/B', pct: 46 },
]

const CONTACT_GROUPS = [
  { initial: 'V', name: 'VIP customers', count: '2,340 contacts' },
  { initial: 'C', name: 'Cart abandoners', count: '812 contacts' },
  { initial: 'N', name: 'New this week', count: '496 contacts' },
]

const TEMPLATE_STEPS = [
  { label: 'Details', cls: 'chipx ok' },
  { label: 'Template', cls: 'chipx ok' },
  { label: 'Audience', cls: 'chipx on' },
  { label: 'Schedule', cls: 'chipx' },
  { label: 'Review', cls: 'chipx' },
]

const AUTOMATION_NODES = ['When someone texts “PRICE”', 'Send the price list', 'Tag as interested']

const CONSENT_ROWS = ['Consent recorded per contact', 'STOP handled automatically', '24-hour window respected']

const FUNNEL = [
  { label: 'Queued', width: '100%', value: '12,480 · 100%' },
  { label: 'Sent', width: '99.6%', value: '12,431 · 99.6%' },
  { label: 'Delivered', width: '97.2%', value: '12,127 · 97.2%' },
  { label: 'Read', width: '68.4%', value: '8,530 · 68.4%' },
  { label: 'Replied', width: '15.9%', value: '1,984 · 15.9%' },
]

const STEPS = [
  {
    n: '01',
    d: '0%',
    title: 'Connect your number',
    body: 'Link your WhatsApp Business number through the official Cloud API. Your data stays yours.',
  },
  {
    n: '02',
    d: '5%',
    title: 'Import and segment',
    body: 'Bring in contacts from a spreadsheet, tag them and record consent as you go.',
  },
  {
    n: '03',
    d: '10%',
    title: 'Send, then talk',
    body: 'Launch a campaign or an automation, then answer replies from a shared, real-time inbox.',
  },
]

/** Manifesto words; `g` marks the words that turn green on scroll. */
const MANIFESTO: { t: string; g?: boolean }[] = [
  { t: 'Customers' },
  { t: 'don’t' },
  { t: 'need' },
  { t: 'more' },
  { t: 'messages.' },
  { t: 'They' },
  { t: 'need' },
  { t: 'the', g: true },
  { t: 'right', g: true },
  { t: 'one,', g: true },
  { t: 'at', g: true },
  { t: 'the', g: true },
  { t: 'right', g: true },
  { t: 'time', g: true },
  { t: '—' },
  { t: 'sent' },
  { t: 'with' },
  { t: 'consent,' },
  { t: 'answered' },
  { t: 'like' },
  { t: 'a' },
  { t: 'human.' },
]

const PLANS = [
  {
    key: 'free',
    d: '0%',
    tier: 'Free trial',
    badge: 'No card needed',
    price: '$0',
    priceNote: 'to start',
    desc: 'Everything you need to run your first campaigns and conversations.',
    cta: 'Start free trial',
    pro: false,
    features: [
      '100 messages',
      'Up to 50 contacts',
      'Campaigns, templates and automations',
      'Shared real-time inbox',
      'Consent and opt-out tools',
    ],
  },
  {
    key: 'pro',
    d: '4%',
    tier: 'Pro',
    badge: 'For growing teams',
    price: '$50',
    priceNote: 'per month',
    desc: 'No caps on contacts or messages sent through Nudge.',
    cta: 'Upgrade to Pro',
    pro: true,
    features: [
      'Unlimited contacts',
      'Unlimited messages',
      'Everything in the free trial',
      'Priority support',
    ],
  },
]

const TRUST = [
  { d: '0%', title: 'Official API', body: 'Runs on Meta’s WhatsApp Business Platform.' },
  { d: '3%', title: 'Consent-first', body: 'Opted-out contacts are never messaged.' },
  { d: '6%', title: 'Quality-aware', body: 'Paced sending that protects your number.' },
  { d: '9%', title: 'Real-time', body: 'Replies and statuses as they happen.' },
]

const FAQ = [
  {
    q: 'Is this the official WhatsApp API?',
    a: 'Yes. Nudge connects to the WhatsApp Business Platform (Cloud API) from Meta, so you send from your own verified business number — no workarounds and no risk of a banned account.',
  },
  {
    q: 'Do I need approved templates?',
    a: 'To start a conversation, yes — Meta reviews templates first. Create and submit them inside Nudge, or sync the ones you already have.',
  },
  {
    q: 'Can I message anyone?',
    a: 'Only people who agreed to hear from you. Nudge tracks consent per contact, leaves opted-out contacts out of every campaign and handles STOP replies automatically.',
  },
  {
    q: 'What happens when the free trial runs out?',
    a: 'Sending pauses once you’ve used your 100 trial messages or reached 50 contacts. Nothing is deleted — upgrade to Pro and both limits lift straight away.',
  },
  {
    q: 'What does WhatsApp charge for messages?',
    a: 'Meta charges per delivered template message, with rates that depend on the message category and the country. Replies inside the 24-hour customer service window are free-form. These fees are billed by Meta, separate from your Nudge plan.',
  },
  {
    q: 'Will replies show up in real time?',
    a: 'Yes. Replies land in the shared inbox the moment they arrive, and delivery and read ticks update live.',
  },
]

/** Brand mark: green bubble with an arrow. */
function Mark({ size, stroke = 2.4 }: { size: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M16 2C8.3 2 2 7.8 2 15c0 3.2 1.3 6.2 3.5 8.4L4 29.5l6.6-2.6c1.7.7 3.5 1 5.4 1 7.7 0 14-5.8 14-13S23.7 2 16 2z"
        fill="#25D366"
      />
      <path
        d="M10.5 15h10m-4-4.5 4.5 4.5-4.5 4.5"
        stroke="#0B0F0D"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}

function Arrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

function Check({ color }: { color: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

function Plus() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

/** Read / delivered tick marks. */
function Tick() {
  return (
    <svg width="16" height="11" viewBox="0 0 16 11" fill="none" stroke="#34B7F1" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m1 6 3 3 6-7M7 9l1 .6 6-7.6" />
    </svg>
  )
}

/** Feature-card icon (18px, ink stroke). */
function FeatureIcon({ children }: { children: ReactNode }) {
  return (
    <div className="ic">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0B0F0D" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
      </svg>
    </div>
  )
}

export default function LandingPage() {
  const { session } = useAuth()
  const signedIn = session !== null

  // Signed-in visitors (e.g. on /welcome) get app links instead of auth links.
  const startTo = signedIn ? '/inbox' : '/signup'
  const signInTo = signedIn ? '/inbox' : '/login'
  const signInLabel = signedIn ? 'Open app' : 'Sign in'

  useEffect(() => {
    const prevTitle = document.title
    document.title = TITLE

    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    const created = meta === null
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'description'
      document.head.appendChild(meta)
    }
    const prevDescription = meta.content
    meta.content = DESCRIPTION

    return () => {
      document.title = prevTitle
      if (created) meta?.remove()
      else if (meta) meta.content = prevDescription
    }
  }, [])

  return (
    <div className="nudge-landing">
      <div className="nav-shell">
        <div className="wrap">
          <nav className="nav" aria-label="Main">
            <a className="brand" href="#top" aria-label="Nudge home">
              <Mark size={28} />
              nudge
            </a>
            <div className="nav-links">
              <a href="#features">Product</a>
              <a href="#how">How it works</a>
              <a href="#pricing">Pricing</a>
              <a href="#faq">FAQ</a>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <Link className="btn btn-ghost" style={{ height: 40, padding: '0 16px', fontSize: 14 }} to={signInTo}>
                {signInLabel}
              </Link>
              <Link className="btn btn-primary" style={{ height: 40, padding: '0 16px', fontSize: 14 }} to={startTo}>
                Get started
              </Link>
            </div>
          </nav>
        </div>
      </div>

      <main id="top">
        <section className="wrap hero">
          <span className="pill up d1">
            <span className="dot" />
            Built on the official WhatsApp Business Platform
          </span>
          <h1>
            <span className="line">
              <span>The right message,</span>
            </span>
            <span className="line">
              <span>
                <em>right on time.</em>
              </span>
            </span>
          </h1>
          <p className="lead up d2">
            Nudge is the WhatsApp marketing platform for teams that care about timing, consent and conversation — campaigns, a
            shared inbox and automations in one calm workspace.
          </p>
          <div className="cta-row up d3">
            <Link className="btn btn-primary" to={startTo}>
              Get started
              <Arrow />
            </Link>
            <a className="btn btn-ghost" href="#how">
              See how it works
            </a>
          </div>
          <div className="fine up d4">Consent-first by design · Connect your number in minutes</div>

          <HeroVideo />

          <div className="shot" aria-hidden="true">
            <div className="app">
              <div className="side">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 8px 16px',
                    fontWeight: 600,
                    letterSpacing: '-0.04em',
                    fontSize: 16,
                  }}
                >
                  <Mark size={20} stroke={2.6} />
                  nudge
                </div>
                {SIDEBAR_ITEMS.map((item) => (
                  <div className={item.on ? 'item on' : 'item'} key={item.label}>
                    {item.label}
                    {item.badge ? <span className="badge">{item.badge}</span> : null}
                  </div>
                ))}
              </div>
              <div className="main">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 500, letterSpacing: '-0.03em' }}>Good morning, Priya</div>
                    <div style={{ marginTop: 4, fontSize: 12, color: 'var(--nl-dim)' }}>Last 14 days · illustrative data</div>
                  </div>
                  <span className="chipx">14 days</span>
                </div>
                <div className="kpis">
                  {KPIS.map((k) => (
                    <div className="kpi" key={k.label}>
                      <span className="mono">{k.label}</span>
                      <b>
                        <span className={`cnt ${k.cls}`} />
                        {k.value}
                      </b>
                      <small>{k.delta}</small>
                    </div>
                  ))}
                </div>
                <div className="grid2">
                  <div className="panel">
                    <span className="mono">Delivery over time</span>
                    <svg viewBox="0 0 600 170" width="100%" height={170} preserveAspectRatio="none" style={{ marginTop: 10 }}>
                      <g stroke="rgba(11,15,13,.07)">
                        <path d="M0 40H600M0 90H600M0 140H600" />
                      </g>
                      <path d="M0 130C60 112 90 120 140 96S230 84 280 66 380 74 430 48 540 38 600 18V170H0Z" fill="rgba(11,15,13,.04)" />
                      <path
                        className="draw"
                        d="M0 130C60 112 90 120 140 96S230 84 280 66 380 74 430 48 540 38 600 18"
                        stroke="#25D366"
                        strokeWidth={2.4}
                        fill="none"
                        strokeLinecap="round"
                      />
                      <path
                        d="M0 152C60 144 100 146 150 126S240 116 290 102 390 98 440 80 540 70 600 54"
                        stroke="rgba(11,15,13,.3)"
                        strokeWidth={1.6}
                        fill="none"
                        strokeDasharray="4 5"
                      />
                    </svg>
                  </div>
                  <div className="panel">
                    <span className="mono">Recent campaigns</span>
                    <div className="camp">
                      {CAMPAIGNS.map((c) => (
                        <div key={c.name}>
                          {c.name}
                          <span className="t">
                            <i style={{ width: `${c.pct}%` }} />
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="chatcard">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--nl-muted)' }}>
                <span
                  className="avatar"
                  style={{ width: 22, height: 22, fontSize: 10, background: 'var(--nl-green)', color: 'var(--nl-text)' }}
                >
                  L
                </span>
                Lumen Coffee · live reply
              </div>
              <div className="chatwall">
                <div className="bub in m1">Your Saturday tasting is confirmed. Want to add a pastry box?</div>
                <div className="bub in typing" style={{ padding: '0 12px' }}>
                  <i />
                  <i />
                  <i />
                </div>
                <div className="bub out m3">
                  Yes please!
                  <span className="tick">
                    <Tick />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="strip" aria-hidden="true">
          <div className="strip-in">
            {[...STRIP_ITEMS, ...STRIP_ITEMS].map((label, i) => (
              <span key={`strip-${i}`}>{label}</span>
            ))}
          </div>
        </div>

        <section className="band" id="features">
          <div className="wrap">
            <span className="mono rv">Product</span>
            <h2 className="rv">Everything between “hello” and “bought”.</h2>
            <p className="sub rv">One workspace for campaigns, conversations and the automations that quietly do the rest.</p>

            <div className="bento">
              <article className="card w7 rv" style={cssVar('--d', '0%')}>
                <FeatureIcon>
                  <path d="m22 2-7 20-4-9-9-4z" />
                  <path d="M22 2 11 13" />
                </FeatureIcon>
                <h3>Campaigns that feel one-to-one.</h3>
                <p>
                  Choose an approved template, map every variable, pick your audience and schedule it. Sending is paced to protect
                  your number.
                </p>
                <div className="ui">
                  <div className="steps-row">
                    {TEMPLATE_STEPS.map((step) => (
                      <span key={step.label} className={step.cls}>
                        {step.label}
                      </span>
                    ))}
                  </div>
                  <div style={{ marginTop: 12 }}>
                    {CONTACT_GROUPS.map((g) => (
                      <div className="row" key={g.name}>
                        <span className="avatar">{g.initial}</span>
                        {g.name}
                        <span className="r">{g.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </article>

              <article className="card w5 rv" style={cssVar('--d', '4%')}>
                <FeatureIcon>
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </FeatureIcon>
                <h3>One inbox for every reply.</h3>
                <p>Replies land in real time with delivery and read ticks, assignment and a 24-hour window guard.</p>
                <div className="ui" style={{ background: '#EFEAE2', display: 'grid', gap: 8 }}>
                  <div className="bub in" style={{ opacity: 1 }}>
                    Can I add a pastry box?
                  </div>
                  <div className="bub out" style={{ opacity: 1 }}>
                    Of course — added.
                    <span className="tick">
                      <Tick />
                    </span>
                  </div>
                </div>
              </article>

              <article className="card rv" style={cssVar('--d', '0%')}>
                <FeatureIcon>
                  <rect x="3" y="3" width="18" height="18" rx="3" />
                  <path d="M8 9h8M8 13h5" />
                </FeatureIcon>
                <h3>Templates, approved and reusable.</h3>
                <p>Build, submit and sync templates with live previews.</p>
                <div className="ui">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span className="mono" style={{ color: 'var(--nl-text)' }}>
                      order_shipped
                    </span>
                    <span className="chipx ok">Approved</span>
                  </div>
                  <div style={{ lineHeight: 1.7 }}>
                    Hi <span className="var">first_name</span>, your order <span className="var">order_id</span> is on its way.
                  </div>
                </div>
              </article>

              <article className="card rv" style={cssVar('--d', '4%')}>
                <FeatureIcon>
                  <circle cx="6" cy="6" r="3" />
                  <circle cx="18" cy="18" r="3" />
                  <path d="M9 6h4a5 5 0 0 1 5 5v4" />
                </FeatureIcon>
                <h3>Automations that run themselves.</h3>
                <p>Keyword triggers, welcome messages, hand-offs.</p>
                <div className="ui">
                  {AUTOMATION_NODES.map((node, i) => (
                    <Fragment key={node}>
                      {i > 0 ? <div className="wire" /> : null}
                      <div className="node">{node}</div>
                    </Fragment>
                  ))}
                </div>
              </article>

              <article className="card rv" style={cssVar('--d', '8%')}>
                <FeatureIcon>
                  <path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6z" />
                  <path d="m9 12 2 2 4-4" />
                </FeatureIcon>
                <h3>Consent is the default.</h3>
                <p>Opt-ins recorded, opt-outs honoured, automatically.</p>
                <div className="ui">
                  {CONSENT_ROWS.map((row) => (
                    <div className="row" key={row}>
                      {row}
                      <span className="r">on</span>
                    </div>
                  ))}
                </div>
              </article>

              <article className="card w12 rv">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 48, alignItems: 'center' }}>
                  <div>
                    <FeatureIcon>
                      <path d="M3 3v18h18" />
                      <path d="m7 15 4-5 4 3 5-7" />
                    </FeatureIcon>
                    <h3 style={{ fontSize: 34, marginTop: 8 }}>See who read it. Know who replied.</h3>
                    <p style={{ marginTop: 12 }}>Delivery, reads and replies for every campaign, live as they happen.</p>
                  </div>
                  <div className="funnel" aria-hidden="true">
                    {FUNNEL.map((row) => (
                      <div className="f-row" key={row.label}>
                        <span>{row.label}</span>
                        <span className="track">
                          <i style={{ width: row.width }} />
                        </span>
                        <b>{row.value}</b>
                      </div>
                    ))}
                    <div style={{ fontSize: 12, color: 'var(--nl-dim)' }}>Illustrative data</div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="dark" id="how" style={{ marginTop: 16 }}>
          <div className="wrap">
            <span className="mono rv">How it works</span>
            <h2 className="rv">Up and sending in three steps.</h2>
            <div className="steps">
              {STEPS.map((s) => (
                <div className="step rv" style={cssVar('--d', s.d)} key={s.n}>
                  <span className="n">{s.n}</span>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="wrap manifesto">
          <h2>
            {MANIFESTO.map((w, i) => (
              <Fragment key={`word-${i}`}>
                {i > 0 ? ' ' : null}
                <span className={w.g ? 'w g' : 'w'} style={cssVar('--i', String(i))}>
                  {w.t}
                </span>
              </Fragment>
            ))}
          </h2>
          <div className="trust">
            {TRUST.map((t) => (
              <div className="rv" style={cssVar('--d', t.d)} key={t.title}>
                <strong>{t.title}</strong>
                {t.body}
              </div>
            ))}
          </div>
        </section>

        <section className="wrap sec" id="pricing">
          <span className="mono rv">Pricing</span>
          <h2 className="rv">Start free. Upgrade when you’re sending.</h2>
          <p className="sub rv">
            Try Nudge with real conversations on the free trial, then move to Pro when you’re ready to scale.
          </p>
          <div className="plans">
            {PLANS.map((plan) => (
              <article className={plan.pro ? 'plan pro rv' : 'plan rv'} style={cssVar('--d', plan.d)} key={plan.key}>
                <div className="tier">
                  {plan.tier}
                  <span className="badge">{plan.badge}</span>
                </div>
                <div className="price">
                  {plan.price}
                  <small>{plan.priceNote}</small>
                </div>
                <p className="desc">{plan.desc}</p>
                {plan.pro ? (
                  <Link className="btn btn-primary" to={startTo}>
                    {plan.cta}
                    <Arrow />
                  </Link>
                ) : (
                  <Link className="btn btn-ghost" to={startTo}>
                    {plan.cta}
                  </Link>
                )}
                <ul>
                  {plan.features.map((f) => (
                    <li key={f}>
                      <Check color={plan.pro ? '#25D366' : '#0A7A43'} />
                      {f}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <p className="plan-note rv">
            WhatsApp charges per delivered template message, with rates that depend on the message category and the country. Those
            fees are billed by Meta and are separate from your Nudge plan.
          </p>
        </section>

        <section className="wrap sec" id="faq">
          <div className="faq">
            <div className="rv">
              <span className="mono">FAQ</span>
              <h2 style={{ fontSize: 'clamp(36px,4.4vw,60px)' }}>Good questions.</h2>
            </div>
            <div className="rv" style={cssVar('--d', '4%')}>
              {FAQ.map((f, i) => (
                <details key={f.q} open={i === 0}>
                  <summary>
                    {f.q}
                    <span className="plus" aria-hidden="true">
                      <Plus />
                    </span>
                  </summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="cta">
          <div className="orb" aria-hidden="true" />
          <h2 className="rv" style={{ position: 'relative' }}>
            Give your customers a nudge.
          </h2>
          <div className="cta-row rv" style={{ position: 'relative', ...cssVar('--d', '4%') }}>
            <Link className="btn btn-primary" to={startTo}>
              Get started
              <Arrow />
            </Link>
            <Link className="btn btn-ghost-d" to={signInTo}>
              {signInLabel}
            </Link>
          </div>
          <div className="giant" aria-hidden="true">
            nudge
          </div>
        </section>
      </main>

      <footer className="wrap">
        <div className="footer">
          <div>
            <a className="brand" href="#top" style={{ padding: 0, color: 'var(--nl-text)' }}>
              <Mark size={24} />
              nudge
            </a>
            <p style={{ margin: '14px 0 0', maxWidth: 260, lineHeight: 1.6 }}>The right message, right on time.</p>
          </div>
          <div>
            <h4>Product</h4>
            <a href="#features">Campaigns</a>
            <a href="#features">Inbox</a>
            <a href="#features">Templates</a>
            <a href="#features">Automations</a>
          </div>
          <div>
            <h4>Company</h4>
            <a href="#how">How it works</a>
            <a href="#pricing">Pricing</a>
            <a href="#faq">FAQ</a>
          </div>
          <div>
            <h4>Account</h4>
            <Link to={signInTo}>{signInLabel}</Link>
            <Link to={startTo}>Get started</Link>
          </div>
        </div>
        <div className="legal">
          © 2026 Nudge. Nudge is not affiliated with, endorsed by or sponsored by WhatsApp or Meta Platforms, Inc. WhatsApp is a
          trademark of Meta Platforms, Inc. Product figures shown are illustrative.
        </div>
      </footer>
    </div>
  )
}
