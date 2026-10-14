# Build & Deploy Checklist (resume point)

Legend: [x] done · [ ] todo · [~] in progress · [!] blocked (see note)

## 0. Planning
- [x] Architecture & API contract — `docs/PLAN.md`
- [x] DB schema — `supabase/migrations/0001_init.sql`
- [x] Root scaffold (npm workspaces, .gitignore, .env local secrets)

## 1. Supabase (Chrome "Browser 1" = nishiraj profile, org StreakBattle)
- [x] Pause project BondDay (user approved) to free a free-tier slot
- [x] Create project `kynzora-whatsapp` — ref `rqshjlshjdiexhtqlwne`, region ap-southeast-2 (Sydney), URL https://rqshjlshjdiexhtqlwne.supabase.co
- [x] Run `0001_init.sql` in SQL editor (verified realtime: campaigns, conversations, messages)
- [x] Auth: Site URL `https://whatsapp.kynzora.co`, redirect URLs (+ localhost:5173)
- [~] Publishable key `sb_publishable_Yc-xR8m5wwNdZk_0oVSEWQ_GxlzyCzA` → `apps/web/.env.production` (after web agent finishes). Secret key: auto-mode blocked Claude from reading it → USER pastes `SUPABASE_SERVICE_ROLE_KEY` (Settings → API Keys → secret `sb_secret_…`) into Render env
- [ ] After API is live: run `0002_cron.sql` (pg_cron + pg_net tick every 5 min, webhook log cleanup)

## 2. Code
- [x] API (`apps/api`) — subagent done (typecheck/build/12 tests pass): Hono, auth, WhatsApp client, webhooks, worker, campaigns, templates, media
- [x] Web foundation (`apps/web`) — done: Vite/TS/Tailwind/shadcn + animate-ui + lucide-animated, design system, shell, auth, routing
- [~] Web pages A — Inbox, Contacts, Automations (subagent running)
- [~] Web pages B — Dashboard, Templates, Campaigns (subagent running; Settings done by foundation)
- [ ] Typecheck + build both apps, local smoke test
- [ ] Review pass (security, RLS usage, mobile)

## 3. GitHub
- [x] Create private repo `nishirajmane/whatsapp-marketing` (GitHub logged in on Browser 1)
- [x] Push `main` (git credential works from this PC)

## 4. Render (Chrome "Browser 2" = Kynzora profile, workspace "Kynzora's workspace")
- [x] Web Service `kynzora-reach-api` (srv-db7f0h59fdbs73e0abl0), root `apps/api`, build `npm install --include=dev && npm run build`, start `npm start`, free, Singapore, health `/health`, URL https://kynzora-reach-api.onrender.com
- [~] Env vars: non-secrets + ENCRYPTION_KEY (Render-generated) set. USER must add: SUPABASE_SERVICE_ROLE_KEY, META_WHATSAPP_APP_SECRET, META_WHATSAPP_WEBHOOK_VERIFY_TOKEN (first deploy failed only on these)
- [x] Custom domain `whatsapp-api.kynzora.co` added (CNAME in Cloudflare, DNS only)
- [ ] `/health` returns ok

## 5. Cloudflare (Browser 2, zone kynzora.co)
- [x] Pages project `kynzora-reach` (build `npm run build -w apps/web`, output `apps/web/dist`, NODE_VERSION=22) — first build OK
- [x] Custom domain `whatsapp.kynzora.co` (initializing)
- [x] DNS CNAME `whatsapp-api` → kynzora-reach-api.onrender.com (DNS only)

## 6. Meta / WhatsApp (user)
- [ ] Webhook URL `https://whatsapp-api.kynzora.co/webhooks/whatsapp` + verify token, subscribe `messages`, `message_template_status_update`
- [ ] In app Settings → connect WABA ID, Phone Number ID, permanent access token (System User token)

## 7. Production verification
- [ ] Sign up → workspace created
- [ ] Connect number, sync templates
- [ ] Import contacts CSV, send test template, campaign end-to-end, webhook statuses update
- [ ] Inbox realtime inbound + reply
- [ ] Mobile layout check (375px)

## Notes / decisions
- Supabase free plan limit hit (2 projects) → user chose: pause BondDay.
- Secrets live only in local gitignored `.env` files and in Render env (pasted by user). Never commit.
- META_WHATSAPP_APP_SECRET supplied has 33 hex chars (Meta app secrets are 32) — verify with user if webhook signature checks fail.
- No Meta access token / WABA ID supplied yet → entered by user in app Settings after deploy.
