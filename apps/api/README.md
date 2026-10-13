# Kynzora Reach API

Hono + TypeScript backend: authenticated REST API for Meta-touching operations, the WhatsApp webhook
receiver, and the in-process campaign worker. Contract: `docs/PLAN.md` §5. Schema: `supabase/migrations/0001_init.sql`.

## Run

```bash
npm install                      # from the repo root (npm workspaces)
cp apps/api/.env.example apps/api/.env   # fill in values
npm run dev -w apps/api          # tsx watch on :PORT
npm run typecheck -w apps/api
npm test -w apps/api             # node:test unit tests
npm run build -w apps/api && npm start -w apps/api
```

## Environment

| Variable | Notes |
|---|---|
| `PORT` | default 10000 (Render) |
| `PUBLIC_API_URL` | used to build the webhook URL shown in Settings |
| `WEB_ORIGIN` | comma-separated CORS origins; `http://localhost:5173` added when not production |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | service-role client (bypasses RLS) |
| `ENCRYPTION_KEY` | 64 hex chars; AES-256-GCM for stored access tokens |
| `META_WHATSAPP_API_VERSION` | default `v25.0` |
| `META_WHATSAPP_APP_SECRET` | webhook `X-Hub-Signature-256` verification |
| `META_WHATSAPP_WEBHOOK_VERIFY_TOKEN` | webhook GET handshake |
| `META_WHATSAPP_ACCESS_TOKEN`, `_PHONE_NUMBER_ID`, `_WABA_ID` | optional bootstrap/fallback values |

## Endpoints

Public: `GET /health`, `ALL /internal/tick`, `GET|POST /webhooks/whatsapp`.

Authenticated (`Authorization: Bearer <supabase token>`, `x-workspace-id: <uuid>`), errors are
`{ "error": { "code", "message" } }`:

| | |
|---|---|
| `GET /api/whatsapp/account` | `{ account, webhook: { url, verifyToken }, defaults: { phoneNumberId, wabaId, hasEnvToken } }` |
| `POST /api/whatsapp/connect` | owner/admin; `{ wabaId, phoneNumberId, accessToken? }` -> `{ account }` |
| `POST /api/whatsapp/refresh` | `{ account }` |
| `DELETE /api/whatsapp/account` | owner/admin; `{ ok }` |
| `POST /api/templates/sync` | `{ synced }` |
| `POST /api/templates` | `{ name, language, category, components, parameterFormat? }` -> `{ template }` |
| `DELETE /api/templates/:id` | `{ ok }` |
| `POST /api/messages/send` | text or template -> `{ message }` (409 `WINDOW_CLOSED` / `OPTED_OUT`) |
| `POST /api/campaigns/:id/launch` | `{ scheduledAt? }` -> `{ campaign }` |
| `POST /api/campaigns/:id/cancel` | `{ campaign }` |
| `POST /api/campaigns/:id/test` | `{ phone }` -> `{ ok, waMessageId }` |
| `GET /api/media/:mediaId` | binary stream |

Meta failures are returned as `502` with code `META_<code>`.

## Layout

`src/index.ts` wiring - `src/routes/*` REST - `src/webhooks/*` Meta webhook (signature check, inbound
messages, statuses, template events, opt keywords, automations) - `src/worker.ts` campaign dispatcher -
`src/lib/*` Graph client, crypto, template parameter building, messaging, account cache.
