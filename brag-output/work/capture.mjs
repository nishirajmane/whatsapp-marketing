// node capture.mjs <landscape|vertical> stills <outDir> t1 t2 ...   → PNG stills
// node capture.mjs <landscape|vertical> frames <outDir> [fps]       → every frame as JPEG
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const [fmt = 'landscape', mode = 'stills', outDir = 'stills', ...rest] = process.argv.slice(2)
const L = fmt === 'landscape'
const viewport = L ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 }
mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({ channel: 'msedge', headless: true })
const page = await browser.newPage({ viewport, deviceScaleFactor: 1 })
await page.goto(`http://localhost:5199/?fmt=${fmt}`, { waitUntil: 'networkidle' })
await page.waitForFunction(() => typeof window.__setT === 'function')

const shot = async (t, file, type) => {
  await page.evaluate((x) => window.__setT(x), t)
  await page.screenshot({ path: file, type, ...(type === 'jpeg' ? { quality: 95 } : {}) })
}

if (mode === 'stills') {
  for (const t of rest.map(Number)) await shot(t, path.join(outDir, `${fmt}-${t.toFixed(2)}.png`), 'png')
} else {
  const fps = Number(rest[0] ?? 30)
  const dur = await page.evaluate(() => window.__duration)
  const n = Math.round(dur * fps)
  for (let i = 0; i < n; i++) {
    await shot(i / fps, path.join(outDir, `f${String(i).padStart(5, '0')}.jpg`), 'jpeg')
    if (i % 60 === 0) console.log(`${fmt} ${i}/${n}`)
  }
}
await browser.close()
