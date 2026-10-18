# Nudge — brag plan

**Format:** landscape 1920×1080, 30fps · **Length:** 20.5s · **Tone:** `polished`, with direction "ElevenLabs product-film calm" (from the reference post)

## Inspiration — ElevenLabs "ElevenAgents Architect" (Instagram, 12 Oct 2026)

What we're borrowing (the feel, not the content):

- **Warm off-white canvas** with a soft, pillowy tiled grid in the background.
- **Typed hook:** one word typed between thin cursor bars (`|Your|`), centred on a blank canvas.
- **Logo lockup as a bookend:** the product name is tiny and calm, at the very start and the very end.
- **Floating real UI:** dark and light panels drift in layers, with a light popover showing a checklist ("Gathering data…") that ticks through.
- **Tiny mono annotations:** small uppercase monospace labels with leader dots float around a central tile, like a spec sheet.
- **Soft blurred gradient fields** (magenta, sand) behind a single composer box.
- **Restraint:** slow eases, no hard cuts, lots of empty space, nothing shouty.

Where we differ: theirs runs 67s. Ours is a 20s cut, and Nudge's own colours replace their gradients. Backgrounds stay neutral (warm white → soft grey → near-black `#0B141A`). WhatsApp green `#25D366` shows up only as crisp fills (bubbles, ticks, buttons), which is Nudge's own design rule.

## The thing (answers)

- **What it is:** WhatsApp marketing on the official WhatsApp Business Platform: campaigns, a shared inbox, templates and automations in one workspace.
- **For whom:** small businesses whose customers already live on WhatsApp (cafés, shops, local services, especially in India).
- **What sets it apart:** it sends like a careful human. Daily quotas, warm-up, frequency caps, skipping people you've already messaged, business hours, cooldowns. And a no-jargon automation builder that also works in Hindi.
- **Best claim (their own copy):** "Everything between 'hello' and 'bought'."
- **Visual hook:** a single WhatsApp bubble typing itself onto a blank canvas, then its ticks turning blue.
- **Real UI to show:** `WhatsAppBubble` + `MessageTicks`, the campaign funnel, the inbox thread + composer, automation steps (trigger → send → wait → tag → stop), the `LogoMark` + wordmark.
- **One-line caption:** "The right message, right on time."

## Angle

**"A message, nudged on its way."** The whole film follows one message. It's typed, sent at the right pace, read, replied to, and followed up automatically. The logo is literally a bubble with an arrow, so the film ends by turning the bubble back into the mark.

## Storyboard (20.5s)

| # | Time | Scene | On screen | Motion / transition | Sound |
|---|---|---|---|---|---|
| 1 | 0.0–2.6 | **Hook** | Warm off-white pillow grid. Between cursor bars, `Your customers are on WhatsApp.` types out, then holds for 1.2s once settled. | Grid breathes slowly. A caret blinks. | Soft pad swells in; quiet key clicks under the typing. |
| 2 | 2.6–4.8 | **Reveal** | The typed line shrinks into a green outbound bubble. The Nudge lockup (mark + lowercase `nudge`) sits small beneath it, with the tagline "The right message, right on time." | The bubble's arrow does the `nudge` hop from the real logo animation. | A single warm pluck on the downbeat. |
| 3 | 4.8–9.4 | **Campaigns** | A real WhatsApp preview in the centre: header image + "Your Saturday tasting is confirmed. Want to add a pastry box?" with quick-reply buttons. Mono annotations float around it, ElevenLabs-style: `{{1}} → PRIYA` · `HEADER IMAGE` · `250 / DAY · WARM-UP` · `SKIPS ALREADY MESSAGED`. Then the ticks go ✓ → ✓✓ → blue ✓✓, and the funnel counts up: Sent → Delivered → Read → Replied. | Labels draw in on leader lines, one by one. The camera pushes in slowly. | Soft tick sounds, tuned to the key, one per tick change. |
| 4 | 9.4–13.4 | **Inbox** | A soft grey-to-white blurred field. The inbox thread card floats up: "Priya: Yes please! 2 croissants 🥐" arrives live. A `24h window open` pill sits in the corner. The agent types a reply in the composer (styled like the reference composer box) and hits send. | The old scene fades out, then the new one fades in (staggered, no muddy crossfade). The reply slides up. | A gentle "pop" on the inbound message, a soft whoosh on send. |
| 5 | 13.4–17.6 | **Automations** | Layered cards, like the reference's floating panels: `When someone types PRICE` → `Send template` → `Wait 1 day` → `Tag: interested` → `Stop`. A light popover checklist ticks through: `Business hours ✓` `Cooldown ✓` `Run history ✓`. Then a language toggle flips the step labels to Hindi. | The cards stack in at depth. Checks tick one by one. The Hindi flip is a soft vertical text swap. | Three rising plucks for the checks. |
| 6 | 17.6–20.5 | **Outro** | Everything collapses back into one green bubble, which morphs into the Nudge mark. The lockup holds with "Everything between 'hello' and 'bought'." | The background dips to near-black `#0B141A`, then the lockup holds for 1.6s. | The pad resolves on the tonic; a final soft chime. |

Every readable line settles for at least ~0.3s per word. Scenes change by staggered fades or a dip through the background, never a busy double exposure.

## Visual identity

- **Fonts:** Geist Variable (UI and headlines, tight tracking), Geist Mono (annotations, uppercase, small). Imported from the project's own `@fontsource-variable` packages.
- **Colours** (from `apps/web/src/index.css`): primary `#25D366`, ink on green `#0B0F0D`, dark canvas `#0B141A`, plus WhatsApp bubble and tick tokens. The canvas is a warm off-white (~`#F6F5F2`) as a nod to the reference.
- **Reuse:** the real `LogoMark`, `WhatsAppBubble`, `MessageTicks`, the theme tokens, and the landing page's own illustrative copy. They're rendered from the project's source rather than redrawn.

## Data and privacy

All names and messages are fictional or taken from the landing page's illustrative copy ("Priya", the Saturday tasting). No real numbers, phone numbers, workspace data, API hosts or keys. Funnel numbers are marked "illustrative".

## Sound

One synthesized piece: a soft pad and plucks in D major at ~96 BPM, with the effects (ticks, pop, whoosh, chime) tuned to the same key and kept under the music. Mixed to around −16 LUFS.

## Build approach

A small Vite page in `brag-output/work/` that imports the real components and tokens from `apps/web/src`. Every frame is a pure function of `t`. Playwright (installed into `work/` only) captures the frames, and ffmpeg muxes the audio. I'll check stills from every scene and mid-transition before the full render.

## Open questions

1. **End card URL:** show `whatsapp.kynzora.co`, or keep the end card brand-only (no "Kynzora" visible)?
2. **Language beat:** keep the Hindi flip in the automations scene?
3. **Format:** landscape only, or a vertical 1080×1920 cut too, for Instagram/Reels like the reference?
