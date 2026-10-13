# Build & Deploy Checklist (resume point)

Legend: [x] done · [ ] todo · [~] in progress · [!] blocked (see note)

## 0. Planning
- [x] Architecture & API contract — `docs/PLAN.md`
- [x] DB schema — `supabase/migrations/0001_init.sql`
- [x] Root scaffold (npm workspaces, .gitignore, .env local secrets)

## 1. Supabase (Chrome "Browser 1" = nishiraj profile, org StreakBattle)
- [ ] Pause project BondDay (user approved) to free a free-tier slot
- [ ] Create project `kynzora-whatsapp` (region ap-south-1 Mumbai)
- [ ] Run `0001_init.sql` in SQL editor
- [ ] Auth: Site URL `https://whatsapp.kynzora.co`, redirect URLs (+ localhost:5173)
- [ ] Copy URL + anon key → `apps/web/.env.production`; service role key → local `apps/api/.env` (never committed)
- [ ] After API is live: run `0002_cron.sql` (pg_cron + pg_net tick every 5 min, webhook log cleanup)

## 2. Code
- [ ] API (`apps/api`) — subagent: Hono, auth, WhatsApp client, webhooks, worker, campaigns, templates, media
- [ ] Web foundation (`apps/web`) — subagent: Vite/TS/Tailwind/shadcn + animate-ui + lucide-animated, design system, shell, auth, routing
- [ ] Web pages A — Inbox, Contacts, Automations
- [ ] Web pages B — Dashboard, Templates, Campaigns, Settings
- [ ] Typecheck + build both apps, local smoke test
- [ ] Review pass (security, RLS usage, mobile)

## 3. GitHub
- [ ] Create private repo `nishirajmane/whatsapp-marketing`
- [ ] Push `main`

## 4. Render (Chrome "Browser 2" = Kynzora profile, workspace "Kynzora's workspace")
- [ ] New Web Service from repo, root `apps/api`, Node, free plan, region Singapore
- [ ] Env vars — user pastes secrets block from local `apps/api/.env.render` via "Add from .env"
- [ ] Custom domain `whatsapp-api.kynzora.co`
- [ ] `/health` returns ok

## 5. Cloudflare (Browser 2, zone kynzora.co)
- [ ] Pages project from GitHub repo (build `npm ci && npm run build -w apps/web`, output `apps/web/dist`)
- [ ] Custom domain `whatsapp.kynzora.co`
- [ ] DNS CNAME `whatsapp-api` → Render host (DNS only)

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
