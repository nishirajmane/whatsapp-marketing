// Soundtrack for the Nudge brag: soft D-major pad + plucks (100 BPM) with in-key SFX.
// node synth.mjs out.wav   → 48 kHz stereo 16-bit WAV, 21 s
import { writeFileSync } from 'node:fs'

const SR = 48000
const DUR = 21
const N = SR * DUR
const L = new Float32Array(N)
const R = new Float32Array(N)
const BEAT = 60 / 100

const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12)
// D3=50 F#3=54 A3=57 B3=59 C#4=61 D4=62 E4=64 F#4=66 G4=67 A4=69 B4=71 D5=74 F#5=78 A5=81 B5=83 D6=86
const add = (i, l, r) => { if (i >= 0 && i < N) { L[i] += l; R[i] += r } }

// ── pad: detuned soft partials, slow attack/release, one-pole lowpass per voice
function pad(notes, t0, t1, gain = 0.032, bright = 0.12) {
  const a = 1.2, rel = 1.4
  for (const [ni, m] of notes.entries()) {
    const f = hz(m)
    const pan = (ni / Math.max(1, notes.length - 1)) * 0.6 - 0.3
    let lp = 0
    const s0 = Math.floor(t0 * SR), s1 = Math.min(N, Math.floor((t1 + rel) * SR))
    for (let i = s0; i < s1; i++) {
      const t = i / SR
      const env = Math.min(1, (t - t0) / a) * (t > t1 ? Math.max(0, 1 - (t - t1) / rel) : 1)
      const ph = 2 * Math.PI * f * t
      const raw = Math.sin(ph) + 0.5 * Math.sin(ph * 1.003 + 1) + 0.35 * Math.sin(ph * 2.001) + 0.15 * Math.sin(ph * 3.002)
      lp += bright * (raw - lp)
      const v = lp * env * gain * (1 + 0.08 * Math.sin(2 * Math.PI * 0.3 * t + ni))
      add(i, v * (1 - pan), v * (1 + pan))
    }
  }
}

// ── pluck: Karplus-Strong, soft
function pluck(m, t0, gain = 0.12, pan = 0, decay = 0.996) {
  const f = hz(m)
  const len = Math.round(SR / f)
  const buf = new Float32Array(len)
  let seed = m * 9301 + Math.round(t0 * 1000)
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  for (let k = 0; k < len; k++) buf[k] = rnd()
  // pre-soften the excitation
  for (let k = 1; k < len; k++) buf[k] = 0.5 * (buf[k] + buf[k - 1])
  const s0 = Math.floor(t0 * SR), n = Math.floor(SR * 2.2)
  let idx = 0, lp = 0
  for (let j = 0; j < n; j++) {
    const nxt = (idx + 1) % len
    const v = decay * 0.5 * (buf[idx] + buf[nxt])
    buf[idx] = v
    idx = nxt
    lp += 0.35 * (v - lp)
    const atk = Math.min(1, j / 60)
    add(s0 + j, lp * gain * atk * (1 - pan), lp * gain * atk * (1 + pan))
  }
}

// ── sine blip / tick (in key)
function blip(m, t0, gain = 0.05, len = 0.18, pan = 0) {
  const f = hz(m), s0 = Math.floor(t0 * SR), n = Math.floor(len * SR)
  for (let j = 0; j < n; j++) {
    const t = j / SR
    const env = Math.min(1, t / 0.004) * Math.exp(-t / (len / 4))
    const v = (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t)) * env * gain
    add(s0 + j, v * (1 - pan), v * (1 + pan))
  }
}

// ── bell chime: inharmonic partials
function bell(m, t0, gain = 0.08) {
  const f = hz(m), s0 = Math.floor(t0 * SR), n = Math.floor(3.2 * SR)
  const parts = [[1, 1, 1.6], [2.0, 0.45, 1.1], [2.76, 0.25, 0.7], [5.4, 0.08, 0.35]]
  for (let j = 0; j < n; j++) {
    const t = j / SR
    let v = 0
    for (const [r, g, d] of parts) v += g * Math.sin(2 * Math.PI * f * r * t) * Math.exp(-t / d)
    v *= Math.min(1, t / 0.003) * gain
    add(s0 + j, v * 0.9, v * 1.1)
  }
}

// ── soft key click: band-limited noise burst
function click(t0, gain = 0.018, pan = 0) {
  const s0 = Math.floor(t0 * SR), n = Math.floor(0.025 * SR)
  let seed = Math.round(t0 * 99991)
  let a = 0, b = 0
  for (let j = 0; j < n; j++) {
    seed = (seed * 16807) % 2147483647
    const w = (seed / 2147483647) * 2 - 1
    a += 0.5 * (w - a); b += 0.08 * (a - b)
    const v = (a - b) * Math.exp(-j / (SR * 0.006)) * gain
    add(s0 + j, v * (1 - pan), v * (1 + pan))
  }
}

// ── whoosh: filtered noise swell
function whoosh(t0, len = 0.5, gain = 0.05) {
  const s0 = Math.floor(t0 * SR), n = Math.floor(len * SR)
  let seed = Math.round(t0 * 7919) + 3
  let a = 0, b = 0
  for (let j = 0; j < n; j++) {
    seed = (seed * 16807) % 2147483647
    const w = (seed / 2147483647) * 2 - 1
    const x = j / n
    const cut = 0.02 + 0.12 * Math.sin(Math.PI * x)
    a += cut * (w - a); b += 0.01 * (a - b)
    const env = Math.sin(Math.PI * x) ** 2
    const v = (a - b) * env * gain
    add(s0 + j, v * (1 - (x - 0.5)), v * (1 + (x - 0.5)))
  }
}

// ── soft sub pulse
function thump(t0, gain = 0.12) {
  const s0 = Math.floor(t0 * SR), n = Math.floor(0.35 * SR)
  for (let j = 0; j < n; j++) {
    const t = j / SR
    const f = 46 + 50 * Math.exp(-t / 0.03)
    const v = Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.09) * Math.min(1, t / 0.004) * gain
    add(s0 + j, v, v)
  }
}

// ───────── arrangement ─────────
// chords: D(add9) · G(maj7) · Bm7 · Asus→A · D
const D_ = [50, 57, 62, 64, 66], G_ = [43 + 12, 59, 62, 66, 67], Bm = [47, 54, 59, 62, 69], Asus = [45, 57, 62, 64, 69], A_ = [45, 57, 61, 64, 69]
pad(D_, 0.0, 5.0, 0.03, 0.08)
pad(G_, 4.8, 9.8)
pad(Bm, 9.6, 13.8)
pad(Asus, 13.6, 16.4)
pad(A_, 16.2, 17.9)
pad([38, 50, 57, 62, 66, 69], 17.9, 20.0, 0.04, 0.1)

// arpeggio plucks on the 100 BPM grid (8ths), sitting low in the mix
const arps = [
  [2.4, 5.0, [74, 69, 66, 69]],
  [5.0, 9.8, [71, 67, 74, 67]],
  [9.8, 13.8, [71, 66, 74, 66]],
  [13.8, 17.8, [73, 69, 76, 69]],
]
for (const [a, b, notes] of arps) {
  for (let k = 0; ; k++) {
    const t = Math.ceil(a / (BEAT / 2)) * (BEAT / 2) + k * (BEAT / 2)
    if (t >= b - 0.05) break
    const acc = k % 4 === 0 ? 1 : 0.6
    pluck(notes[k % notes.length], t, 0.055 * acc, k % 2 ? 0.25 : -0.25, 0.994)
  }
}
// gentle pulse in the middle section
for (let t = 5.4; t < 17.8; t += BEAT * 2) thump(t, 0.09)

// ── SFX (all in D major) ──
// hook typing: soft clicks
for (let k = 0; k < 18; k++) click(0.22 + k * 0.047 + (k % 3) * 0.006, 0.02, (k % 5) * 0.1 - 0.2)
// reveal accent + ticks
pluck(74, 2.75, 0.16, 0); pluck(62, 2.75, 0.1, 0)
blip(81, 3.55, 0.03, 0.12); blip(86, 4.0, 0.035, 0.15)
// campaign annotations: one blip each, rising pentatonic
;[[78, 5.6], [81, 5.85], [83, 6.1], [86, 6.35]].forEach(([m, t], i) => blip(m, t, 0.022, 0.16, i % 2 ? 0.4 : -0.4))
blip(81, 7.0, 0.03, 0.12); blip(86, 7.5, 0.035, 0.15)
whoosh(7.7, 0.6, 0.035)
// inbox: inbound pop, typing, send whoosh, ticks
blip(74, 10.55, 0.05, 0.12); blip(78, 10.6, 0.035, 0.14)
for (let k = 0; k < 20; k++) click(11.25 + k * 0.045 + (k % 4) * 0.005, 0.016, 0.15)
whoosh(12.15, 0.4, 0.05); blip(86, 12.36, 0.03, 0.12)
blip(81, 12.8, 0.025, 0.1); blip(86, 13.2, 0.03, 0.14)
// automations: step stack, checks, Hindi flip
for (let i = 0; i < 5; i++) click(14.15 + i * 0.16, 0.014, -0.2)
;[[81, 14.95], [83, 15.35], [86, 15.75]].forEach(([m, t]) => { pluck(m, t, 0.07, 0.3); blip(m + 12, t, 0.012, 0.1) })
whoosh(16.45, 0.5, 0.04)
// outro: swell + bell + arrow hop
whoosh(17.6, 0.7, 0.045)
bell(74, 18.15, 0.075); bell(62, 18.15, 0.05)
blip(86, 19.05, 0.025, 0.12)

// ── master: gentle bus compression-ish soft clip, fade tail
let peak = 0
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]))
const norm = 0.7 / peak
const out = Buffer.alloc(44 + N * 4)
out.write('RIFF', 0); out.writeUInt32LE(36 + N * 4, 4); out.write('WAVE', 8)
out.write('fmt ', 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22)
out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34)
out.write('data', 36); out.writeUInt32LE(N * 4, 40)
for (let i = 0; i < N; i++) {
  const t = i / SR
  const fade = t > DUR - 0.6 ? (DUR - t) / 0.6 : 1
  const sl = Math.tanh(L[i] * norm * 1.2) * fade, sr = Math.tanh(R[i] * norm * 1.2) * fade
  out.writeInt16LE(Math.round(sl * 32000), 44 + i * 4)
  out.writeInt16LE(Math.round(sr * 32000), 46 + i * 4)
}
writeFileSync(process.argv[2] ?? 'music.wav', out)
console.log('peak before norm', peak.toFixed(3))
