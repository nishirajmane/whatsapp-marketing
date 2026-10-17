# Nudge — WhatsApp Marketing Platform

Production WhatsApp marketing tool built on Meta's **WhatsApp Business Platform (Cloud API)**.
Live at **https://whatsapp.kynzora.co** (web) and **https://whatsapp-api.kynzora.co** (API).

## 1. Stack (all free tiers)

| Layer | Tech | Host |
|---|---|---|
| Web app | React 19 + TypeScript + Vite + Tailwind v4 + shadcn/ui (+ `@animate-ui` components, `@lucide-animated` icons), React Router, TanStack Query, supabase-js, Recharts | Cloudflare Pages → `whatsapp.kynzora.co` |
| API | Node 22 + TypeScript + Hono (`@hono/node-server`), zod, supabase-js (service role) | Render free web service → `whatsapp-api.kynzora.co` |
| DB / Auth / Realtime | Supabase Postgres + RLS, Supabase Auth (email+password), Realtime | Supabase free project `kynzora-whatsapp` |
| Scheduler / keep-alive | Supabase `pg_cron` + `pg_net` pings `GET /internal/tick` every 5 min | Supabase |
| DNS | Cloudflare (zone `kynzora.co`) | Cloudflare |
| Code | GitHub `nishirajmane/whatsapp-marketing` (private), auto-deploy on push to `main` | GitHub |

## 2. Repository layout

```
/apps/web        React SPA (Cloudflare Pages, build: npm run build -w apps/web, output apps/web/dist)
/apps/api        Hono API (Render, root dir apps/api)
/supabase/migrations  SQL migrations (run in order in Supabase SQL editor)
/docs            PLAN.md (this), CHECKLIST.md (progress, resume point)
```

## 3. Responsibilities split

- **Frontend → Supabase directly (RLS-protected):** auth, reading everything, CRUD of contacts, tags, contact_tags, campaign drafts, automations, conversation status/assignment/unread reset, workspace settings.
- **Frontend → API (Bearer = Supabase access token, header `x-workspace-id`):** anything touching Meta or secrets: connect WhatsApp, sync/create/delete templates, send messages, launch/cancel/test campaigns, fetch media.
- **Meta → API:** webhooks (`/webhooks/whatsapp`): inbound messages, delivery statuses, template status updates.
- **API worker (in-process loop, every ~3s):** activates due scheduled campaigns, claims queued recipients (`claim_campaign_recipients`), sends at a throttled rate (≤ 20 msg/s, concurrency 8), marks campaigns completed.

## 4. Data model (see `supabase/migrations/0001_init.sql` — the source of truth)

workspaces · workspace_members · profiles · whatsapp_accounts (token encrypted, column hidden from clients) · contacts · tags · contact_tags · templates · campaigns · campaign_recipients · conversations · messages · automations · webhook_events

Phone format everywhere: **digits only, international, no `+`** (Meta `wa_id` format), e.g. `919876543210`.

Key DB functions:
- `is_workspace_member(ws)` – RLS helper.
- `campaign_audience_count(ws, audience jsonb)` – callable by members (wizard preview).
- `dashboard_stats(ws, days)` – callable by members; returns JSON KPIs + daily series.
- `prepare_campaign_recipients(campaign_id)` – service only.
- `claim_campaign_recipients(limit)` – service only, `FOR UPDATE SKIP LOCKED`.
- `apply_message_status(wa_message_id, status, ts, error_code, error_message)` – service only; monotonic status (sent < delivered < read; failed terminal).
- Triggers: new auth user → profile + workspace + owner membership; message insert → conversation/contact timestamps & unread; recipient status → campaign counters.

`campaigns.audience` JSON: `{ "type": "all" | "tags", "tag_ids": uuid[], "include_pending": boolean }` (opted_out contacts are always excluded).

`campaigns.variables` / `automations.template_variables` JSON (variable mapping):
```json
{
  "body":   [ { "source": "field" | "attribute" | "static", "key": "name", "value": "", "fallback": "there" } ],
  "header": [ ...same shape, for a TEXT header with a variable ],
  "headerMedia": { "type": "image" | "video" | "document", "url": "https://..." } ,
  "buttons": [ { "index": 0, "source": "static", "value": "promo2026" } ]
}
```
- **`automation_runs`** (migration 0008): one row per contact per flow (`automation_id`, `contact_id`, `step_index`, `status` active|completed|cancelled|failed, `next_run_at`, `last_error`); unique while `active`. `automations.steps` is the ordered step array (`text | template | wait | tag | stop`, max 10), with `cooldown_hours`, `business_hours` (`{days:[1..7],start,end}` in the workspace timezone) and `trigger_tag_id`. RPC `cancel_automation_runs(contact)` is called on opt-out.
- `field` keys: `name`, `phone`, `email`. `attribute` key = key in `contacts.attributes`.
- Body array is in order of placeholders as they appear in the body text. Named params (`{{first_name}}`) map by order as well; the API sends `parameter_name` when the template's `parameter_format` is `NAMED`.

## 5. API contract (`https://whatsapp-api.kynzora.co`)

All `/api/*` require `Authorization: Bearer <supabase access_token>` and `x-workspace-id: <uuid>`; the API verifies the JWT and membership. Errors: `{ "error": { "code": string, "message": string } }` with proper HTTP status.

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/health` | – | `{ ok, version, time }` |
| GET | `/api/plan` | – | `{ plan: 'trial'\|'pro', messages_used, messages_limit \| null, contacts_used, contacts_limit \| null }` |
| GET | `/api/pacing` | – | `{ daily_limit, effective_cap, sent_today, remaining_today, warmup_enabled, warmup_started_at, warmup_day, frequency_cap_hours }` |
| PUT | `/api/pacing` | `{ daily_limit: 1..1000, warmup_enabled, frequency_cap_hours: 0..720 }` (owner/admin) | pacing (same shape as GET) |
| GET | `/internal/tick` | – | `{ ok }` (wakes worker; idempotent, public) |
| GET | `/webhooks/whatsapp` | Meta verify (`hub.mode`, `hub.verify_token`, `hub.challenge`) | challenge text |
| POST | `/webhooks/whatsapp` | Meta payload, verified with `X-Hub-Signature-256` | `200` fast |
| GET | `/api/whatsapp/account` | – | `{ account: WhatsAppAccount \| null, webhook: { url, verifyToken } }` |
| POST | `/api/whatsapp/connect` | `{ wabaId, phoneNumberId, accessToken }` | `{ account }` (validates against Graph API, subscribes app to WABA) |
| POST | `/api/whatsapp/refresh` | – | `{ account }` |
| DELETE | `/api/whatsapp/account` | – | `{ ok }` |
| POST | `/api/templates/sync` | – | `{ synced: number }` |
| POST | `/api/templates` | `{ name, language, category, components, parameterFormat?, headerMedia?: { assetId } }` | `{ template }`; `headerMedia` adds an IMAGE header (uploads the asset to Meta if needed) and replaces any client-sent HEADER; `415 UNSUPPORTED_MEDIA`, `502 META_UPLOAD_FAILED` |
| POST | `/api/media/assets/:id/meta-handle` | – | `{ asset }` (uploads the image to Meta's Resumable Upload API once, stores `meta_handle`; `404 NOT_FOUND`, `415 UNSUPPORTED_MEDIA` (only jpeg/png/webp, max 16 MB), `502 META_UPLOAD_FAILED`) |
| DELETE | `/api/templates/:id` | – | `{ ok }` |
| POST | `/api/messages/send` | `{ contactId, type: "text", text }` or `{ contactId, type: "template", templateId, variables }` | `{ message }`; `409 WINDOW_CLOSED` if free-form text outside the 24h window; `409 OPTED_OUT` for templates to opted-out contacts |
| POST | `/api/campaigns/:id/launch` | `{ scheduledAt?: ISO string \| null }` | `{ campaign }` |
| POST | `/api/campaigns/:id/pause` | – | `{ campaign }` (only `sending`/`scheduled`; else `409 INVALID_STATUS`) |
| POST | `/api/campaigns/:id/resume` | – | `{ campaign }` (only `paused`; else `409 INVALID_STATUS`) |
| POST | `/api/campaigns/:id/cancel` | – | `{ campaign }` (scheduled, sending or paused) |
| POST | `/api/campaigns/:id/test` | `{ phone }` | `{ ok, waMessageId }` |
| GET | `/api/media/:mediaId` | – | binary stream (frontend fetches as blob with auth header) |
| POST | `/api/automations` | `{ name, trigger_type: keyword|welcome|tag_added, keywords?, match_type?, steps?, cooldown_hours?, business_hours?, trigger_tag_id?, is_active?, priority? }` (legacy `response_type/response_text/template_id/template_variables` map to a one-step flow when `steps` is absent) | automation (201); `400 VALIDATION_ERROR` |
| PUT | `/api/automations/:id` | partial of the above | automation |
| DELETE | `/api/automations/:id` | – | `{ ok }` |
| GET | `/api/automations/:id/runs?limit=50` | – | `{ runs: [{ id, contact_id, contact_name, contact_phone, step_index, status, next_run_at, last_error, created_at }] }` |
| POST | `/api/automations/tag-added` | `{ contact_id, tag_id }` | `{ ok }` (web calls this after adding a tag so `tag_added` flows fire) |

Header-media error (HTTP 400): `HEADER_MEDIA_REQUIRED` when a template with an IMAGE/VIDEO/DOCUMENT header is sent (message send, campaign launch/test) without `variables.headerMedia.url`.

Plan-limit errors (HTTP 402): `PLAN_LIMIT_MESSAGES` (send, campaign launch/test when the trial's 100 outbound messages would be exceeded) and `PLAN_LIMIT_CONTACTS` (creating/importing contacts beyond 50 on trial; raised by a DB trigger and mapped by the API).

Webhook URL to configure in Meta App → WhatsApp → Configuration: `https://whatsapp-api.kynzora.co/webhooks/whatsapp`, subscribe to `messages` (and `message_template_status_update`).

## 6. Environment variables

**API (Render):**
```
NODE_ENV=production
PORT=10000
PUBLIC_API_URL=https://whatsapp-api.kynzora.co
WEB_ORIGIN=https://whatsapp.kynzora.co
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...            (secret)
ENCRYPTION_KEY=<64 hex chars>            (secret, AES-256-GCM for stored access tokens)
META_WHATSAPP_API_VERSION=v25.0
META_WHATSAPP_APP_SECRET=...             (secret, webhook signature)
META_WHATSAPP_WEBHOOK_VERIFY_TOKEN=...   (secret)
META_WHATSAPP_ACCESS_TOKEN=              (optional fallback / bootstrap)
META_WHATSAPP_PHONE_NUMBER_ID=           (optional, pre-fills connect form)
META_WHATSAPP_WABA_ID=                   (optional)
META_WHATSAPP_APP_ID=                    (optional; required for media uploads / image template headers)
```
**Web (build-time, public):** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (publishable), `VITE_API_URL`.

## 7. Product scope (v1)

1. **Auth** – sign up / sign in / forgot + reset password; workspace auto-created.
2. **Dashboard** – KPIs (contacts, opted-in, messages sent, delivery & read rate, replies), 14/30-day chart, recent campaigns, setup checklist (connect number → sync templates → import contacts → first campaign).
3. **Inbox** – realtime conversation list (search, open/closed filter, unread), chat thread with WhatsApp-style bubbles & ticks, 24h-window banner, send text or template, contact side panel, mobile list→thread navigation.
4. **Contacts** – searchable/paginated table, tag filter, add/edit sheet, CSV import with column mapping + phone normalisation + opt-in confirmation, bulk tag / delete / opt-out, CSV export, tag manager.
5. **Templates** – grid with phone-mockup preview, status badges, sync from Meta, create template (header/body/footer/buttons with live preview), delete.
6. **Campaigns** – list with progress & rates; wizard (details → template + variable mapping → audience with live count → schedule/now → review + test send); detail page with realtime funnel (queued → sent → delivered → read → replied, failed) and recipients table; cancel.
7. **Automations** – keyword auto-replies + welcome message (text or template), opt-in/opt-out keywords (STOP/START) handled automatically.
8. **Settings** – WhatsApp connection (connect / refresh / disconnect, quality & tier), webhook URL + verify token, workspace (name, timezone, opt-out keywords/replies), profile, theme.

**Automation flows.** An automation is a trigger (`keyword`, `welcome`, `tag_added`) plus up to 10 steps. A matching trigger only inserts an `automation_runs` row (skipped if the contact has an active run or the last run is within `cooldown_hours`); the worker tick executes due runs: `text` (only within the 24h window, else the run fails with `window_closed`), `template` (must be APPROVED, else `template_unavailable`), `wait` (reschedules `next_run_at`), `tag` add/remove, `stop`. Send steps are deferred to the next window when `business_hours` is set and closed. Sends count toward the trial message limit but not the campaign daily quota. Opt-out cancels active runs; a failed send fails only that run (no retry).

**Plans.** `workspaces.plan` is `trial` (default: 100 outbound messages lifetime, 50 contacts) or `pro` ($50/month, unlimited platform usage; Meta's per-message fees are billed by Meta separately). Usage comes from the `plan_usage` RPC. The API blocks over-limit sends, rejects campaigns larger than the remaining allowance, and the worker skips recipients (`PLAN_LIMIT`) once the allowance runs out. Automation and opt-in/out auto-replies are never blocked but count toward usage. Payments are not integrated yet; the Upgrade button is a placeholder (`TODO(payments)`).

**Media.** Images live in the public Supabase Storage bucket `media`, tracked in `media_assets`. To create a template with an image header, the API uploads the file to Meta's Resumable Upload API (needs `META_WHATSAPP_APP_ID`), caches the returned handle in `media_assets.meta_handle` (API-written only) and puts `{type:'HEADER', format:'IMAGE', example:{header_handle:[handle]}}` first in the template. At send time the public URL is passed as `variables.headerMedia` and becomes a `header` component with `image: { link }`. Only jpeg/png/webp up to 16 MB for now.

**Send pacing.** Each workspace has a daily send quota (`daily_send_limit`, counted per workspace-timezone day in `daily_sends`). The worker reserves quota with `reserve_daily_sends` before claiming recipients and refunds what it could not use; once the quota is spent, remaining recipients stay queued and resume the next day. Optional warm-up for new numbers caps sends at 20/day on days 1-7 and 50/day on days 8-14 (never above the daily limit), then the daily limit applies. A per-contact frequency cap (default 72 h, `0` disables) defers recipients whose `last_marketing_at` is inside the window; they stay queued, not dropped. Campaigns can be paused (`sending`/`scheduled` -> `paused`) and resumed; already-sent recipients are untouched and paused campaigns are never completed.

## 8. Design system

Brand: **Nudge** — “The right message, right on time.” Friendly, action-driven, modern, sleek. Solid WhatsApp-green primary #25D366 (near-black text on green, `text-primary-ink` #0A7A43 for green text), white / soft-gray #F5F5F3 neutrals, near-black ink #0B0F0D, dark surfaces #0B141A / #111B21, no green tints or glows. Lowercase `nudge` wordmark (Geist 600, -0.05em) + green chat-bubble-with-arrow mark. Geist (UI) + Geist Mono (numbers). Light + dark themes. Desktop: collapsible sidebar. Mobile: bottom tab bar + sheet menu, full-screen thread view in inbox. Subtle motion via animate-ui; animated lucide icons in navigation. WCAG AA contrast, visible focus rings, 44px touch targets.

## 9. Compliance guardrails built in

Opt-out keywords auto-unsubscribe; opted-out contacts never receive campaigns; free-form messages blocked outside the 24h customer-service window; only APPROVED templates are sendable; throttled sending to protect quality rating; webhook signature verification; access tokens encrypted at rest and never exposed to the browser.
