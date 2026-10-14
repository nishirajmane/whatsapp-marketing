-- Nudge — send pacing: daily quota (1), queue spreading (2, uses daily quota), pause/resume (3),
-- per-contact frequency cap (5), warm-up for new numbers (10).

-- ───────── settings ─────────
alter table public.workspaces
  add column if not exists daily_send_limit int not null default 50 check (daily_send_limit between 1 and 10000),
  add column if not exists warmup_enabled boolean not null default false,
  add column if not exists warmup_started_at timestamptz,
  add column if not exists frequency_cap_hours int not null default 72 check (frequency_cap_hours between 0 and 720);

-- Clients cannot change pacing directly; the API validates and writes these.
revoke update (daily_send_limit, warmup_enabled, warmup_started_at, frequency_cap_hours) on public.workspaces from authenticated;

alter table public.contacts add column if not exists last_marketing_at timestamptz;

-- ───────── pause / resume ─────────
alter table public.campaigns drop constraint if exists campaigns_status_check;
alter table public.campaigns add constraint campaigns_status_check
  check (status in ('draft','scheduled','sending','paused','completed','cancelled','failed'));

-- ───────── daily usage ledger ─────────
create table if not exists public.daily_sends (
  workspace_id uuid not null references public.workspaces on delete cascade,
  day date not null,
  sent int not null default 0 check (sent >= 0),
  primary key (workspace_id, day)
);
alter table public.daily_sends enable row level security;
create policy daily_sends_select on public.daily_sends for select to authenticated
  using (public.is_workspace_member(workspace_id));

-- Effective cap for today: warm-up ramps 20/day for 7 days, then 50/day for 7 days, then the full daily limit.
create or replace function public.effective_daily_cap(p_workspace uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  w public.workspaces%rowtype;
  d int;
begin
  select * into w from public.workspaces where id = p_workspace;
  if not found then return 0; end if;
  if w.warmup_enabled and w.warmup_started_at is not null then
    d := floor(extract(epoch from (now() - w.warmup_started_at)) / 86400);
    if d < 7 then return least(w.daily_send_limit, 20); end if;
    if d < 14 then return least(w.daily_send_limit, 50); end if;
  end if;
  return w.daily_send_limit;
end $$;

-- Atomically reserve up to p_want sends from today's quota; returns how many were granted (service role only).
create or replace function public.reserve_daily_sends(p_workspace uuid, p_want int) returns int
language plpgsql security definer set search_path = public as $$
declare
  tz text;
  today date;
  cap int;
  granted int;
begin
  select coalesce(timezone, 'UTC') into tz from public.workspaces where id = p_workspace;
  today := (now() at time zone tz)::date;
  cap := public.effective_daily_cap(p_workspace);
  insert into public.daily_sends (workspace_id, day, sent) values (p_workspace, today, 0)
    on conflict (workspace_id, day) do nothing;
  select least(greatest(cap - sent, 0), greatest(p_want, 0)) into granted
    from public.daily_sends where workspace_id = p_workspace and day = today for update;
  update public.daily_sends set sent = sent + granted where workspace_id = p_workspace and day = today;
  return granted;
end $$;

-- Pacing summary for the dashboard and Settings (members).
create or replace function public.send_pacing(p_workspace uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  w public.workspaces%rowtype;
  today date;
  sent int;
  cap int;
begin
  if not (public.is_workspace_member(p_workspace) or auth.role() = 'service_role') then
    raise exception 'not a member of workspace' using errcode = '42501';
  end if;
  select * into w from public.workspaces where id = p_workspace;
  today := (now() at time zone coalesce(w.timezone, 'UTC'))::date;
  select coalesce((select d.sent from public.daily_sends d where d.workspace_id = p_workspace and d.day = today), 0) into sent;
  cap := public.effective_daily_cap(p_workspace);
  return jsonb_build_object(
    'daily_limit', w.daily_send_limit,
    'effective_cap', cap,
    'sent_today', sent,
    'remaining_today', greatest(cap - sent, 0),
    'warmup_enabled', w.warmup_enabled,
    'warmup_started_at', w.warmup_started_at,
    'warmup_day', case when w.warmup_started_at is null then null
                       else floor(extract(epoch from (now() - w.warmup_started_at)) / 86400)::int end,
    'frequency_cap_hours', w.frequency_cap_hours
  );
end $$;

-- ───────── queue claim: honours pause (via campaign status), per-workspace batching and frequency cap ─────────
drop function if exists public.claim_campaign_recipients(int);

create or replace function public.claim_campaign_recipients(p_limit int default 50, p_workspace uuid default null)
returns setof public.campaign_recipients
language plpgsql security definer set search_path = public as $$
begin
  return query
  update public.campaign_recipients cr set status = 'sending', attempts = cr.attempts + 1, claimed_at = now()
  where cr.id in (
    select r.id from public.campaign_recipients r
    join public.campaigns c on c.id = r.campaign_id
    join public.workspaces w on w.id = r.workspace_id
    join public.contacts ct on ct.id = r.contact_id
    where r.status = 'queued'
      and c.status = 'sending'
      and (p_workspace is null or r.workspace_id = p_workspace)
      -- frequency cap: contacts messaged recently are deferred (stay queued), not dropped
      and (w.frequency_cap_hours = 0 or ct.last_marketing_at is null
           or ct.last_marketing_at <= now() - make_interval(hours => w.frequency_cap_hours))
    order by r.created_at
    limit p_limit
    for update of r skip locked
  )
  returning cr.*;
end $$;

-- ───────── grants ─────────
revoke execute on function public.reserve_daily_sends(uuid, int) from public, anon, authenticated;
grant execute on function public.reserve_daily_sends(uuid, int) to service_role;
revoke execute on function public.claim_campaign_recipients(int, uuid) from public, anon, authenticated;
grant execute on function public.claim_campaign_recipients(int, uuid) to service_role;
revoke execute on function public.effective_daily_cap(uuid) from public, anon;
grant execute on function public.effective_daily_cap(uuid) to authenticated, service_role;
revoke execute on function public.send_pacing(uuid) from public, anon;
grant execute on function public.send_pacing(uuid) to authenticated, service_role;
