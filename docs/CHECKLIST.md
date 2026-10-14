# Build & Deploy Checklist (resume point)

> **Rebrand note:** the product is now **Nudge** (formerly “Kynzora Reach”). These infrastructure names are intentionally unchanged because they identify real, already-provisioned resources or the owner’s own business: domains `whatsapp.kynzora.co` / `whatsapp-api.kynzora.co`, Render service `kynzora-reach-api` (+ onrender URL), Cloudflare Pages project `kynzora-reach`, Supabase project `kynzora-whatsapp`, Meta templates named `kynzora_*`, and the WABA display name “Kynzora”. The web app migrates the old `kynzora-theme` / `kynzora-reach-auth` localStorage keys to `nudge-theme` / `nudge-auth` on first load.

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
- [x] `0002_cron.sql` run (reach-api-tick every 5 min, reach-webhook-cleanup daily)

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
- [x] Env vars complete (user added 3 secrets; META_WHATSAPP_WABA_ID=1057795873914337)
- [x] Custom domain `whatsapp-api.kynzora.co` added (CNAME in Cloudflare, DNS only)
- [x] `/health` ok on https://whatsapp-api.kynzora.co (SSL)

## 5. Cloudflare (Browser 2, zone kynzora.co)
- [x] Pages project `kynzora-reach` (build `npm run build -w apps/web`, output `apps/web/dist`, NODE_VERSION=22) — first build OK
- [x] Custom domain `whatsapp.kynzora.co` (initializing)
- [x] DNS CNAME `whatsapp-api` → kynzora-reach-api.onrender.com (DNS only)

## 6. Meta / WhatsApp (user)
- [x] Webhook switched (user decision) from api.kynzora.co/v1 → https://whatsapp-api.kynzora.co/webhooks/whatsapp; verify 200, signed POST 200 (app secret OK). NOTE: old kynzora-platform no longer receives WA webhooks
- [x] Number connected in app (Kynzora +91 88306 76197, quality High)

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

## RESUME HERE (if session ended)
1. Check page agents' output: `git status` — uncommitted files under apps/web/src/pages/{inbox,contacts,automations,dashboard,templates,campaigns}.
2. `npm run typecheck -w apps/web && npm run build -w apps/web`; fix errors; if pages incomplete, finish them per docs/FRONTEND.md + PLAN.md §7.
3. Polish: Settings card — messaging limit "Unknown" (Meta field changed), name_status raw "NON_EXISTS" label.
4. Commit + push → Cloudflare Pages auto-deploys; verify https://whatsapp.kynzora.co (desktop + 375px), Templates → Sync, send test template, inbox realtime.
