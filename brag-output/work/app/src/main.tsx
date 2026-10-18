import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

import './app.css'
import { DURATION, Film, type Fmt } from './Film'

const q = new URLSearchParams(location.search)
const fmt = (q.get('fmt') ?? 'landscape') as Fmt
const root = createRoot(document.getElementById('root')!)
const render = (t: number) => flushSync(() => root.render(<Film t={t} fmt={fmt} />))

render(Number(q.get('t') ?? 0))

declare global {
  interface Window {
    __setT: (t: number) => Promise<void>
    __duration: number
  }
}

window.__duration = DURATION
window.__setT = async (t) => {
  render(t)
  await document.fonts.ready
  await Promise.all(
    [...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r })),
  )
}

// ?play — loop in real time for previewing in a browser
if (q.has('play')) {
  const start = performance.now()
  const tick = () => {
    render(((performance.now() - start) / 1000) % DURATION)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
