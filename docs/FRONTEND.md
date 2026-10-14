# Nudge — Frontend guide (`apps/web`)

Read this before building a page. The foundation (design system, shell, auth, providers, shared components, API client, Settings) is done; page agents fill in the placeholder pages.

**Stack:** Vite 8 · React 19 · TypeScript 6 (strict) · Tailwind v4 (`@tailwindcss/vite`) · shadcn/ui (style `radix-nova`, Radix primitives) · animate-ui · lucide-animated · React Router 7 (`createBrowserRouter`, data mode) · TanStack Query 5 · supabase-js 2 · react-hook-form + zod 4 · motion · sonner · recharts (via shadcn `chart`) · date-fns 4 · libphonenumber-js · papaparse.

```bash
npm install                      # from the repo root (workspaces)
npm install -w apps/web <pkg>    # add a dependency to the web app
npm run dev -w apps/web          # http://localhost:5173 (needs apps/web/.env.local)
npm run typecheck -w apps/web    # tsc -b --noEmit
npm run build -w apps/web        # tsc -b && vite build → apps/web/dist
npm run lint -w apps/web         # oxlint (warnings are OK, no errors)
```

Env (build-time, public): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL`. Copy `.env.example` → `.env.local`. If any is missing the app renders a config-error screen (`main.tsx` checks before loading supabase).

---

## 1. Folder structure

```
src/
  main.tsx                  config check → lazy-load App
  App.tsx                   Theme → QueryClient → Auth → MotionConfig → Tooltip → Router (+ Toaster)
  router.tsx                all routes (React.lazy per page) + route `handle`s
  config.ts                 env parsing (`config`, `configErrors`)
  index.css                 design tokens (light + dark), utilities
  lib/
    supabase.ts             typed client (`Database` from database.ts)
    database.ts             hand-written Supabase Database type (tables, FKs, RPCs)
    types.ts                row types for every table + JSON shapes (VariableMapping, Audience, DashboardStats …)
    api.ts                  typed API client + ApiError (see §6)
    queryClient.ts          QueryClient defaults
    queryKeys.ts            `qk` key factory (see §7)
    phone.ts                normalizePhone / formatPhone / waMeLink
    format.ts               dates, chat times, numbers, percentages, initials
    templates.ts            parse Meta components, placeholders, render, WhatsApp formatting → React
    variables.ts            resolve VariableMapping against a contact (same rules as API)
    constants.ts            TAG_COLORS, AVATAR_COLORS, TIMEZONES, formatTier, QUALITY_TONE
    utils.ts                `cn` (from the `cn` package — shadcn's clsx+tailwind-merge replacement)
  providers/                ThemeProvider, AuthProvider, WorkspaceProvider, contexts.ts
  hooks/                    useAuth, useWorkspace(+Id), useTheme, useProfile, useDebounce, useMediaQuery/useIsMobile,
                            useRealtime, useInboxUnread, useRouteHandle (+ animate-ui hooks: use-controlled-state …)
  components/
    ui/                     shadcn components (do not hand-edit casually; see §10)
    animate-ui/             animate-ui components/primitives (components/radix/*, components/buttons/*, primitives/*)
    animated-icons/         lucide-animated icons + index.ts (useAnimatedIcon)
    brand/Logo.tsx          <Logo variant=full|mark|wordmark|stacked/>, <LogoMark tone=tile|green|mono animated/>, <Wordmark/>
    layout/                 AppShell, AppSidebar, TopBar, MobileTabBar (+More sheet), ConnectionPill, ThemeToggle, UserMenu, nav.ts
    auth/                   AuthLayout, BrandIllustration
    shared/                 reusable app components (see §4) — barrel: `@/components/shared`
    system/                 ErrorBoundary, ErrorFallback, RouteError, RouteGuards, FullPageLoader, PageSkeleton, ConfigErrorScreen
  pages/
    auth/                   Login, Signup, ForgotPassword, ResetPassword (done)
    settings/               Settings (done)
    dashboard/ inbox/ contacts/ campaigns/ templates/ automations/   ← placeholders to replace
    NotFoundPage.tsx
```

Page files must keep their **exact paths and default exports** (router lazy-imports them). Put page-private components next to the page (e.g. `pages/contacts/ContactSheet.tsx`, `pages/contacts/useContacts.ts`). Promote to `components/shared` only if two pages need it.

---

## 2. Design tokens & rules

Defined in `src/index.css` as oklch CSS variables (`:root` + `.dark`), exposed as Tailwind colours.

| Token | Use |
|---|---|
| `background` / `foreground` | page canvas / body text (faint warm-tinted neutrals) |
| `card`, `popover` | surfaces (cards, menus, dialogs) |
| `primary` (green) + `primary-foreground` (near-black #0B0F0D, never white) | primary buttons, active nav, focus, brand fills. Green as **text** (links, eyebrow labels, icons on light surfaces) must use `text-primary-ink` (AA on light backgrounds) — never `text-primary` |
| `highlight` (amber) + `highlight-foreground` | sparing emphasis: "new", promos, placeholders chips, badges. **Not** for hovers |
| `secondary`, `muted`, `accent` | subtle fills; `accent` = hover/selected rows & menu items |
| `muted-foreground` | secondary text (AA on background) |
| `success` / `warning` / `info` / `destructive` (+ `-foreground`) | semantic states. Soft style: `bg-success/10 text-success` |
| `border`, `input`, `ring` | lines, inputs, focus |
| `chart-1..5` | green · blue · amber · violet · slate (use `var(--chart-n)` in Recharts / `ChartConfig`) |
| `sidebar-*` | sidebar only |
| `wa-wallpaper`, `wa-bubble-in`, `wa-bubble-out`, `wa-meta`, `wa-link`, `wa-tick` | WhatsApp chat surfaces (inbox thread, previews) |

Other tokens: radius `--radius` 0.625rem → `rounded-sm/md/lg/xl/2xl…`; cards use `rounded-xl`. Shadows `shadow-xs…2xl` are soft & tinted (dark-mode aware). Fonts: `font-sans` = Geist, `font-mono` = Geist Mono.

Custom utilities: `font-numeric` (Geist Mono + tabular-nums — **use for KPIs, counts, phone numbers, IDs, timestamps in tables**), `pb-safe` / `pt-safe` / `mb-safe` (safe-area insets), `bg-dots` (dotted texture), animations `animate-fade-up`, `animate-float`, `animate-pulse-soft`.

Rules
- Use semantic tokens only (`bg-primary`, `text-muted-foreground`, `bg-destructive/10` …). Raw Tailwind palette colours only for user-chosen tag colours (`TAG_COLORS`) and avatars.
- Both themes must work — never hard-code `bg-white`/`text-black` for UI chrome.
- Touch targets: shadcn `Button`, `Input`, `Select` are already `h-11` on mobile and `h-9` from `md:` up. Icon buttons `size="icon"` = 44px on mobile. Keep custom tappables ≥ 44px on mobile (`min-h-11 md:min-h-9`).
- Focus: keep `focus-visible:ring-3 focus-visible:ring-ring/50` on custom interactive elements.
- Motion: subtle. The app is wrapped in `<MotionConfig reducedMotion="user">` and CSS disables animations under `prefers-reduced-motion`.
- Layout widths: the shell gives pages `max-w-7xl` + padding. Don't add outer padding in pages.
- No horizontal scroll at 360px. Wide tables → cards on mobile (see §9).

---

## 3. Installed UI components

**shadcn (`@/components/ui/*`)**: accordion, alert, alert-dialog, avatar, badge, breadcrumb, button, calendar, card, chart, checkbox, command, dialog, drawer, dropdown-menu, empty, field (Field, FieldLabel, FieldError, FieldDescription, FieldGroup…), hover-card, input, input-group, kbd, label, popover, progress, radio-group, scroll-area, select, separator, sheet, sidebar, skeleton, sonner (`Toaster`, themed via our ThemeProvider), spinner, switch, table, tabs, textarea, toggle, toggle-group, tooltip.

**animate-ui (`@/components/animate-ui/components/radix/*`)** — prefer these for overlays/controls: `tabs` (animated highlight; `Tabs, TabsList, TabsTrigger, TabsContent, TabsContents`), `dialog`, `sheet` (`side="right|left|top|bottom"`), `alert-dialog`, `dropdown-menu` (animated highlight), `popover`, `tooltip`, `hover-card`, `accordion`, `switch`, `checkbox`, `radio-group`, `toggle`, `toggle-group`, `progress`.
Buttons (`components/buttons/*`): `button`, `copy`, `ripple`.
Primitives: `primitives/texts/counting-number` (`CountingNumber`), `sliding-number`, `shimmering`; `primitives/effects/highlight`, `auto-height`, `fade`.
Note: animate-ui `buttonVariants` differ from shadcn's — for normal buttons use `@/components/ui/button`.

**lucide-animated (`@/components/animated-icons`)**: Home, MessageCircleMore, Users, Send, FileText, Workflow, Settings, LayoutGrid, Plus, RefreshCW, Sparkles, Logout, Sun, Moon, SunMoon, Link, CheckCheck, Rocket, Zap, User, Menu (`…Icon`). They animate on their own hover; to animate on a parent's hover:

```tsx
const icon = useAnimatedIcon()
<Button {...icon.handlers}><PlusIcon ref={icon.ref} size={16} className="flex items-center" /> New</Button>
```
Use them for nav and key CTAs only; plain `lucide-react` icons everywhere else.

---

## 4. Shared components (`@/components/shared`)

| Component | Props (main) | Notes |
|---|---|---|
| `PageHeader` | `title, description?, actions?, eyebrow?, children?` | Top of every page. Actions stretch full-width on mobile. |
| `EmptyState` | `icon?, title, description?, action?, variant='card'\|'plain', size='sm'\|'md'\|'lg'` | Zero states / errors in sections. |
| `StatCard` | `label, value?, format='number'\|'percent'\|'integer', display?, delta?, deltaLabel?, positiveIsGood=true, icon?, tone?, sparkline?, hint?, loading?, onClick?` | KPI tile; animated count-up; `sparkline` slot ~96×40px. |
| `AnimatedNumber` | `value, format, decimals` | Count-up in Geist Mono (≥10K → "12.3K"). |
| `WhatsAppPreview` | `components, bodyValues?, headerValues?, headerMediaUrl?, documentName?, businessName?, time?, status='read', perspective='business'\|'customer', frame=true, highlightPlaceholders=true, useExamples=true` | Phone mockup (or bare chat with `frame={false}`) rendering a template. Values: array by placeholder order or record by name. |
| `WhatsAppBubble` | `direction, children, time?, status?, tail?, media?, buttons?` | Single chat bubble — reuse in the Inbox thread. |
| `MessageTicks` | `status, size?` | pending ⏱ / sent ✓ / delivered ✓✓ / read ✓✓ blue / failed ⚠. Nothing for `received`. |
| `StatusBadge` | `kind: 'template'\|'campaign'\|'message'\|'recipient'\|'optIn'\|'whatsapp'\|'conversation'\|'quality', status, label?, size?, dot?` | Single source of status colours/labels (`STATUS_MAP`, `getStatusDef`). |
| `TagBadge` | `name, color?, size?, onRemove?` | Colours: emerald, sky, violet, amber, rose, slate, lime, orange. `TagColorSwatch` for pickers. |
| `ContactAvatar` | `name?, phone?, seed?, size='xs'…'xl', indicator?` | Initials, deterministic colour. |
| `ConfirmDialog` | `trigger? \| open/onOpenChange, title, description?, confirmLabel?, variant='destructive'\|'default', onConfirm (async ok), confirmDisabled?` | Spinner while `onConfirm` promise runs; errors toast and keep it open. |
| `ResponsiveDialog` | `open?, onOpenChange?, trigger?, title, description?, children, footer?, size='sm'\|'md'\|'lg'\|'xl'` | Dialog ≥ md, bottom Drawer on mobile. For forms put `form="id"` on the footer submit button. |
| `DataTablePagination` | `page (1-based), pageSize, total, onPageChange, onPageSizeChange?, itemLabel?, selectedCount?, isFetching?` | Server-side pagination footer. |
| `SearchInput` | `onSearch(debounced), value?, placeholder?, debounce=300` | Escape clears. |
| `CopyButton` | `value, label?, toastMessage?, variant?, size?` | Icon-only when no label. |
| `ConnectionGate` | `children, mode='block'\|'banner', feature?` | Wrap anything that needs a connected number (campaign wizard, template create/sync, inbox composer). Never flashes a false CTA while the API wakes. |
| `ChipInput` | `value: string[], onChange, transform?, placeholder?, max?, disabled?, id?` | Keywords/tags entry (Enter/comma/paste). |
| `PasswordInput`, `PasswordStrength` | input props / `password` | |

System: `ErrorBoundary` (`resetKey`, `fallback`), `ErrorFallback`, `PageSkeleton`, `FullPageLoader`.

---

## 5. Providers & hooks

- `useAuth()` → `{ session, user, loading, isRecovery, signIn, signUp, signOut, resetPassword, updatePassword }`.
- `useWorkspace()` → `{ workspace, workspaceId, role, canManage, isLoading, error, refresh, whatsapp }` where `whatsapp = { account, isConnected, webhook, defaults, isLoading, isWaking, isOffline, source: 'api'|'db'|null, error, refetch }`. Pages render only after the workspace loaded, so `useWorkspaceId()` returns a non-null id inside pages.
- `canManage` = owner/admin. Workspace settings & WhatsApp connection are owner/admin only (RLS enforces `workspaces` update).
- `useProfile()` – current `profiles` row.
- `useTheme()` → `{ theme, resolvedTheme, setTheme }`.
- `useDebounce(value, ms)`, `useMediaQuery(q)`, `useIsMobile()` (< 768px), `usePrefersReducedMotion()`.
- `useRealtime(table, filter, onChange, { event?, enabled? })` — see §8.
- `useInboxUnread()` – live count of conversations with `unread_count > 0` (the shell mounts it; key `qk.inboxUnread(wsId)`). After marking a conversation read, invalidate that key.
- `useRouteHandle()` – current route `handle`.

Route `handle` (in `router.tsx`): `{ title, parent?: { title, to }, fullBleed?, hideMobileTabBar? }` drives the top-bar title/breadcrumb and `document.title`. Inbox routes are `fullBleed` (no padding/max-width; `main` is a fixed-height flex column → render `h-full` and manage your own scrolling). `/inbox/:conversationId` also hides the mobile tab bar for a full-screen thread.

---

## 6. API client (`@/lib/api`)

All calls attach `Authorization: Bearer <access_token>` and `x-workspace-id` automatically (set by WorkspaceProvider). Errors throw `ApiError { status, code, message }`; network/timeout → `status 0`, code `NETWORK_ERROR`/`TIMEOUT`. Default timeout 75 s (Render cold start ≈ 50 s).

```ts
api.health()
api.whatsapp.getAccount() / connect({ wabaId, phoneNumberId, accessToken? }) / refresh() / disconnect()
api.templates.sync() → { synced }   api.templates.create({ name, language, category, components, parameterFormat? }) → { template }
api.templates.remove(id)
api.messages.send({ contactId, type: 'text', text }) | ({ contactId, type: 'template', templateId, variables? }) → { message }
   // 409 WINDOW_CLOSED (text outside 24h) · 409 OPTED_OUT
api.campaigns.launch(id, scheduledAt|null) / cancel(id) / test(id, phone) → { ok, waMessageId }
api.media.blob(mediaId) / api.media.objectUrl(mediaId)   // revoke object URLs when done
```
Helpers: `getErrorMessage(err)` (friendly text, incl. "server is waking up"), `isColdStartError(err)`.
Branch on `err.code` for business errors (type `ApiErrorCode`): `WHATSAPP_NOT_CONNECTED`, `WINDOW_CLOSED` (409), `OPTED_OUT` (409), `INVALID_VARIABLES`, `TEMPLATE_REQUIRED`, `INVALID_STATUS` (409), `PHONE_IN_USE` (409), `RATE_LIMITED` (429), `VALIDATION_ERROR`, `FORBIDDEN` (403), `WORKSPACE_REQUIRED`, `UNAUTHENTICATED`, `NOT_FOUND`; client-side `NETWORK_ERROR` / `TIMEOUT` (status 0).
`DELETE /api/whatsapp/account` deletes the account row (after disconnect `whatsapp.account` is `null`).

Media pattern:
```ts
const { data: url } = useQuery({ queryKey: ['media', mediaId], queryFn: ({ signal }) => api.media.objectUrl(mediaId, signal), staleTime: Infinity, gcTime: 10 * 60_000 })
// revoke in an effect cleanup or via queryClient cache removal
```

---

## 7. Data access & React Query conventions

- Read/write Supabase directly for everything RLS allows (PLAN §3); API only for Meta/secrets.
- **Always scope by workspace:** `.eq('workspace_id', workspaceId)` on every query (RLS also checks, but scoping keeps queries correct and fast).
- **Never `select('*')` on `whatsapp_accounts`** — the token column isn't granted and the request fails. Use `WHATSAPP_ACCOUNT_COLUMNS` (or just use `useWorkspace().whatsapp`).
- Select explicit columns where practical. The client is typed: joins work through the FK relationships in `database.ts`, e.g.
  `supabase.from('contacts').select('*, contact_tags(tag:tags(*))', { count: 'exact' }).eq('workspace_id', ws).range(from, to)`
  `supabase.from('conversations').select('*, contact:contacts(*)')`
- RPCs: `supabase.rpc('dashboard_stats', { p_workspace, p_days })` → `DashboardStats`; `supabase.rpc('campaign_audience_count', { p_workspace, p_audience })` → `number`.
- `templates` and `messages` are read-only to clients; `campaigns` insert/update only while `status = 'draft'`.
- Query keys via `qk` (`@/lib/queryKeys`): `[resource, workspaceId, params?]` — e.g. `qk.contacts(ws, { page, search, tagId })`, `qk.campaign(ws, id)`, `qk.messages(ws, conversationId)`. Invalidate with the prefix (`qk.contacts(ws)`).
- Defaults: `staleTime` 30 s, no refetch on focus, no retry on 4xx. Use `placeholderData: keepPreviousData` for paginated lists.

---

## 8. Realtime pattern

Only `messages`, `conversations`, `campaigns` are in the publication.

```tsx
const ws = useWorkspaceId()
const queryClient = useQueryClient()
useRealtime('messages', `conversation_id=eq.${conversationId}`, (payload) => {
  if (payload.eventType === 'INSERT') queryClient.setQueryData(qk.messages(ws, conversationId), (old) => …)
  else queryClient.invalidateQueries({ queryKey: qk.messages(ws, conversationId) })
})
useRealtime('campaigns', `id=eq.${campaignId}`, () => queryClient.invalidateQueries({ queryKey: qk.campaign(ws, campaignId) }))
```
Filter strings use PostgREST syntax; pass `null` to pause. The handler can be inline (ref-stable). One subscription per (table, filter) per mounted component — don't subscribe in list items. `campaign_recipients` is **not** realtime → poll (`refetchInterval: 5000` while `status === 'sending'`).

---

## 9. Responsive patterns

- Breakpoint: mobile < `md` (768px) → bottom tab bar (Home, Inbox, Campaigns, Contacts, More). Content already has bottom padding for it.
- **List → detail (inbox):** on mobile show the list at `/inbox` and the thread at `/inbox/:conversationId` (full screen, tab bar hidden, back button to `/inbox`); on ≥ md show both panes side-by-side.
- **Dialogs:** use `ResponsiveDialog` (drawer on phones). Side panels: animate-ui `Sheet` (`side="right"` desktop, `side="bottom"` mobile if short).
- **Tables → cards:** render `<Table>` in `hidden md:block` and a stacked card list in `md:hidden` (same data, same actions via a `DropdownMenu`). Keep bulk-action bars sticky (`sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-4`).
- Toolbars: `flex flex-col gap-2 sm:flex-row` ; `SearchInput` is full-width on mobile.
- Horizontal tab strips: wrap in `-mx-4 overflow-x-auto px-4` (see Settings).

---

## 10. Form pattern

```tsx
const schema = z.object({ name: z.string().trim().min(1, 'Required'), phone: z.string() })
const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema), defaultValues })
const onSubmit = handleSubmit(async (v) => {
  try { await mutation.mutateAsync(v); toast.success('Saved') } catch (e) { toast.error(getErrorMessage(e)) }
})
<form onSubmit={onSubmit} noValidate>
  <FieldGroup>
    <Field data-invalid={!!errors.name}>
      <FieldLabel htmlFor="name">Name</FieldLabel>
      <Input id="name" aria-invalid={!!errors.name} {...register('name')} />
      <FieldError errors={[errors.name]} />
    </Field>
    {/* Select / ChipInput / Switch via <Controller control={control} name=… render={({ field }) => …} /> */}
  </FieldGroup>
  <Button type="submit" disabled={isSubmitting}>{isSubmitting && <Spinner />}Save</Button>
</form>
```
Phones: validate/normalise with `normalizePhone(input)` (default country IN) → store digits-only; display with `formatPhone`. Toasts: `toast.success/error/promise` from `sonner` (global `<Toaster/>` already mounted).

---

## 11. Do / Don't

- ✅ Scope every query by `workspace_id`; use `qk` keys; invalidate after mutations.
- ✅ Use `StatusBadge`/`TagBadge`/`MessageTicks` for all status UI — no ad-hoc colours.
- ✅ Wrap Meta-dependent actions in `ConnectionGate` and handle `isColdStartError` gracefully (API may take ~50 s to wake).
- ✅ Respect `canManage` for admin-only actions.
- ❌ No `select('*')` on `whatsapp_accounts`; never request/handle the access token client-side beyond the connect form.
- ❌ Don't write to `templates`/`messages` via Supabase (API only); don't edit non-draft campaigns via Supabase.
- ❌ Don't edit files in `components/ui` or `components/animate-ui` for page-specific styling — pass `className`.
- ❌ Don't add new global providers or change `router.tsx` structure without need (adding a route + handle is fine).

**Adding components safely** (run inside `apps/web`):
```bash
npx shadcn@latest add <name>                              # shadcn → src/components/ui
npx shadcn@latest add @animate-ui/components-radix-<name>  # animate-ui (registry names: components-radix-*, components-buttons-*, primitives-texts-*)
npx shadcn@latest add @lucide-animated/<icon> -p src/components/animated-icons   # then export it from animated-icons/index.ts
```
Don't pass `--overwrite` (existing ui files were customised: touch-target sizes, overlays, sonner, tooltip/dropdown styling). After adding animate-ui files, typecheck: they may contain an unused `import * as React` (delete it) or a non-`type` import (`import { type X }`) because of `verbatimModuleSyntax` + `noUnusedLocals`. The registries are configured in `components.json`:
`@animate-ui` → `https://animate-ui.com/r/{name}.json`, `@lucide-animated` → `https://lucide-animated.com/r/{name}.json`.
