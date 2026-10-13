-- Kynzora Reach — initial schema
-- Phone numbers: digits only, international, no '+' (Meta wa_id format).

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ───────────────────────── helpers ─────────────────────────
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ───────────────────────── workspaces & members ─────────────────────────
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  timezone text not null default 'Asia/Kolkata',
  opt_out_keywords text[] not null default array['STOP','UNSUBSCRIBE','CANCEL','OPT OUT','OPTOUT','STOP ALL'],
  opt_in_keywords text[] not null default array['START','SUBSCRIBE','OPT IN','UNSTOP'],
  opt_out_reply text default 'You have been unsubscribed and will no longer receive marketing messages. Reply START to subscribe again.',
  opt_in_reply text default 'Welcome back! You are subscribed again. Reply STOP anytime to unsubscribe.',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'owner' check (role in ('owner','admin','agent')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index on public.workspace_members (user_id);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_workspace_member(ws uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.workspace_members m where m.workspace_id = ws and m.user_id = auth.uid());
$$;

create or replace function public.is_workspace_admin(ws uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.workspace_members m
                 where m.workspace_id = ws and m.user_id = auth.uid() and m.role in ('owner','admin'));
$$;

-- new user → profile + workspace + owner membership
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ws_id uuid;
  ws_name text;
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, nullif(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;

  ws_name := coalesce(nullif(new.raw_user_meta_data->>'workspace_name', ''),
                      coalesce(nullif(split_part(new.raw_user_meta_data->>'full_name', ' ', 1), ''), split_part(new.email, '@', 1)) || '''s workspace');
  insert into public.workspaces (name) values (ws_name) returning id into ws_id;
  insert into public.workspace_members (workspace_id, user_id, role) values (ws_id, new.id, 'owner');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ───────────────────────── whatsapp account ─────────────────────────
create table public.whatsapp_accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces on delete cascade,
  waba_id text not null,
  phone_number_id text not null unique,
  display_phone_number text,
  verified_name text,
  quality_rating text,
  messaging_limit_tier text,
  name_status text,
  access_token_encrypted text not null,
  status text not null default 'connected' check (status in ('connected','error','disconnected')),
  last_error text,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────────────────── contacts & tags ─────────────────────────
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  phone text not null check (phone ~ '^[0-9]{7,15}$'),
  name text,
  email text,
  attributes jsonb not null default '{}'::jsonb,
  opt_in_status text not null default 'pending' check (opt_in_status in ('opted_in','opted_out','pending')),
  opted_in_at timestamptz,
  opted_out_at timestamptz,
  source text not null default 'manual' check (source in ('manual','import','inbound','api')),
  notes text,
  last_inbound_at timestamptz,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, phone)
);
create index contacts_ws_created_idx on public.contacts (workspace_id, created_at desc);
create index contacts_search_idx on public.contacts using gin ((coalesce(name,'') || ' ' || phone || ' ' || coalesce(email,'')) gin_trgm_ops);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null,
  color text not null default 'emerald',
  created_at timestamptz not null default now(),
  unique (workspace_id, name)
);

create table public.contact_tags (
  contact_id uuid not null references public.contacts on delete cascade,
  tag_id uuid not null references public.tags on delete cascade,
  workspace_id uuid not null references public.workspaces on delete cascade,
  created_at timestamptz not null default now(),
  primary key (contact_id, tag_id)
);
create index on public.contact_tags (tag_id);

-- ───────────────────────── templates ─────────────────────────
create table public.templates (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  meta_template_id text,
  name text not null,
  language text not null default 'en_US',
  category text not null default 'MARKETING' check (category in ('MARKETING','UTILITY','AUTHENTICATION')),
  status text not null default 'PENDING',
  parameter_format text not null default 'POSITIONAL' check (parameter_format in ('POSITIONAL','NAMED')),
  components jsonb not null default '[]'::jsonb,
  rejected_reason text,
  quality_score text,
  synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, name, language)
);

-- ───────────────────────── campaigns ─────────────────────────
create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null,
  description text,
  template_id uuid references public.templates on delete set null,
  template_snapshot jsonb,
  status text not null default 'draft' check (status in ('draft','scheduled','sending','completed','cancelled','failed')),
  audience jsonb not null default '{"type":"all","tag_ids":[],"include_pending":false}'::jsonb,
  variables jsonb not null default '{}'::jsonb,
  scheduled_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  total_recipients int not null default 0,
  sent_count int not null default 0,
  delivered_count int not null default 0,
  read_count int not null default 0,
  failed_count int not null default 0,
  replied_count int not null default 0,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index campaigns_ws_created_idx on public.campaigns (workspace_id, created_at desc);
create index campaigns_due_idx on public.campaigns (scheduled_at) where status = 'scheduled';

create table public.campaign_recipients (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns on delete cascade,
  workspace_id uuid not null references public.workspaces on delete cascade,
  contact_id uuid not null references public.contacts on delete cascade,
  phone text not null,
  status text not null default 'queued' check (status in ('queued','sending','sent','delivered','read','failed','skipped')),
  wa_message_id text,
  error_code text,
  error_message text,
  attempts int not null default 0,
  claimed_at timestamptz,
  sent_at timestamptz,
  delivered_at timestamptz,
  read_at timestamptz,
  failed_at timestamptz,
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  unique (campaign_id, contact_id)
);
create index campaign_recipients_queue_idx on public.campaign_recipients (created_at) where status = 'queued';
create index campaign_recipients_campaign_idx on public.campaign_recipients (campaign_id, status);
create index campaign_recipients_wamid_idx on public.campaign_recipients (wa_message_id);
create index campaign_recipients_contact_idx on public.campaign_recipients (contact_id, sent_at desc);

-- ───────────────────────── inbox ─────────────────────────
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  contact_id uuid not null unique references public.contacts on delete cascade,
  status text not null default 'open' check (status in ('open','closed')),
  assigned_to uuid references auth.users on delete set null,
  unread_count int not null default 0,
  last_message_at timestamptz,
  last_message_preview text,
  last_message_direction text check (last_message_direction in ('inbound','outbound')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index conversations_ws_last_idx on public.conversations (workspace_id, last_message_at desc nulls last);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  conversation_id uuid not null references public.conversations on delete cascade,
  contact_id uuid not null references public.contacts on delete cascade,
  direction text not null check (direction in ('inbound','outbound')),
  type text not null default 'text',
  body text,
  payload jsonb not null default '{}'::jsonb,
  wa_message_id text unique,
  status text not null default 'pending' check (status in ('pending','sent','delivered','read','failed','received')),
  error_code text,
  error_message text,
  campaign_id uuid references public.campaigns on delete set null,
  template_name text,
  sent_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  status_updated_at timestamptz
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc);
create index messages_ws_created_idx on public.messages (workspace_id, created_at desc);

-- ───────────────────────── automations ─────────────────────────
create table public.automations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null,
  trigger_type text not null default 'keyword' check (trigger_type in ('keyword','welcome')),
  keywords text[] not null default '{}',
  match_type text not null default 'contains' check (match_type in ('exact','contains','starts_with')),
  response_type text not null default 'text' check (response_type in ('text','template')),
  response_text text,
  template_id uuid references public.templates on delete set null,
  template_variables jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  priority int not null default 0,
  run_count int not null default 0,
  last_run_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.automations (workspace_id, is_active);

-- ───────────────────────── webhook log (service only) ─────────────────────────
create table public.webhook_events (
  id bigserial primary key,
  workspace_id uuid references public.workspaces on delete cascade,
  payload jsonb not null,
  processed boolean not null default false,
  error text,
  received_at timestamptz not null default now()
);
create index on public.webhook_events (received_at);

-- ───────────────────────── updated_at triggers ─────────────────────────
create trigger trg_workspaces_updated before update on public.workspaces for each row execute function public.set_updated_at();
create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger trg_wa_updated before update on public.whatsapp_accounts for each row execute function public.set_updated_at();
create trigger trg_contacts_updated before update on public.contacts for each row execute function public.set_updated_at();
create trigger trg_templates_updated before update on public.templates for each row execute function public.set_updated_at();
create trigger trg_campaigns_updated before update on public.campaigns for each row execute function public.set_updated_at();
create trigger trg_conversations_updated before update on public.conversations for each row execute function public.set_updated_at();
create trigger trg_automations_updated before update on public.automations for each row execute function public.set_updated_at();

-- ───────────────────────── message → conversation/contact bookkeeping ─────────────────────────
create or replace function public.on_message_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  preview text;
begin
  preview := left(coalesce(nullif(new.body, ''), '[' || new.type || ']'), 160);
  update public.conversations c set
    last_message_at = new.created_at,
    last_message_preview = preview,
    last_message_direction = new.direction,
    unread_count = case when new.direction = 'inbound' then c.unread_count + 1 else c.unread_count end,
    status = case when new.direction = 'inbound' then 'open' else c.status end
  where c.id = new.conversation_id;

  update public.contacts ct set
    last_message_at = new.created_at,
    last_inbound_at = case when new.direction = 'inbound' then new.created_at else ct.last_inbound_at end
  where ct.id = new.contact_id;

  -- attribute a reply to the most recent campaign message sent to this contact in the last 72h
  if new.direction = 'inbound' then
    update public.campaign_recipients r set replied_at = new.created_at
    where r.id = (
      select r2.id from public.campaign_recipients r2
      where r2.contact_id = new.contact_id and r2.replied_at is null
        and r2.status in ('sent','delivered','read')
        and r2.sent_at > new.created_at - interval '72 hours'
      order by r2.sent_at desc limit 1
    );
  end if;
  return new;
end $$;

create trigger trg_messages_insert after insert on public.messages
for each row execute function public.on_message_insert();

-- ───────────────────────── recipient status → campaign counters ─────────────────────────
create or replace function public.on_recipient_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  was_sent boolean;
  is_sent boolean;
  was_deliv boolean;
  is_deliv boolean;
begin
  was_sent := old.status in ('sent','delivered','read');
  is_sent := new.status in ('sent','delivered','read');
  was_deliv := old.status in ('delivered','read');
  is_deliv := new.status in ('delivered','read');
  if new.status is distinct from old.status or (new.replied_at is not null and old.replied_at is null) then
    update public.campaigns c set
      sent_count      = c.sent_count + (case when is_sent and not was_sent then 1 when was_sent and not is_sent then -1 else 0 end),
      delivered_count = c.delivered_count + (case when is_deliv and not was_deliv then 1 when was_deliv and not is_deliv then -1 else 0 end),
      read_count      = c.read_count + (case when new.status = 'read' and old.status <> 'read' then 1 when old.status = 'read' and new.status <> 'read' then -1 else 0 end),
      failed_count    = c.failed_count + (case when new.status = 'failed' and old.status <> 'failed' then 1 when old.status = 'failed' and new.status <> 'failed' then -1 else 0 end),
      replied_count   = c.replied_count + (case when new.replied_at is not null and old.replied_at is null then 1 else 0 end)
    where c.id = new.campaign_id;
  end if;
  return new;
end $$;

create trigger trg_recipients_update after update on public.campaign_recipients
for each row execute function public.on_recipient_update();

-- ───────────────────────── RPCs ─────────────────────────

-- Monotonic status update for an outbound WhatsApp message (service role only).
create or replace function public.apply_message_status(
  p_wa_message_id text, p_status text, p_ts timestamptz,
  p_error_code text default null, p_error_message text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  rank_new int := case p_status when 'sent' then 2 when 'delivered' then 3 when 'read' then 4 when 'failed' then 9 else 0 end;
begin
  if rank_new = 0 then return; end if;

  update public.messages m set
    status = p_status,
    error_code = coalesce(p_error_code, m.error_code),
    error_message = coalesce(p_error_message, m.error_message),
    status_updated_at = p_ts
  where m.wa_message_id = p_wa_message_id
    and m.status <> 'failed'
    and rank_new > (case m.status when 'pending' then 1 when 'sent' then 2 when 'delivered' then 3 when 'read' then 4 else 0 end);

  update public.campaign_recipients r set
    status = p_status,
    sent_at = case when p_status in ('sent','delivered','read') then coalesce(r.sent_at, p_ts) else r.sent_at end,
    delivered_at = case when p_status in ('delivered','read') then coalesce(r.delivered_at, p_ts) else r.delivered_at end,
    read_at = case when p_status = 'read' then coalesce(r.read_at, p_ts) else r.read_at end,
    failed_at = case when p_status = 'failed' then p_ts else r.failed_at end,
    error_code = coalesce(p_error_code, r.error_code),
    error_message = coalesce(p_error_message, r.error_message)
  where r.wa_message_id = p_wa_message_id
    and r.status not in ('failed','skipped')
    and rank_new > (case r.status when 'queued' then 0 when 'sending' then 1 when 'sent' then 2 when 'delivered' then 3 when 'read' then 4 else 0 end);
end $$;

-- Audience size preview (members).
create or replace function public.campaign_audience_count(p_workspace uuid, p_audience jsonb) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  v_type text := coalesce(p_audience->>'type', 'all');
  v_pending boolean := coalesce((p_audience->>'include_pending')::boolean, false);
  v_tags uuid[] := coalesce(array(select jsonb_array_elements_text(coalesce(p_audience->'tag_ids','[]'::jsonb))::uuid), '{}');
  v_count int;
begin
  if not (public.is_workspace_member(p_workspace) or auth.role() = 'service_role') then
    raise exception 'not a member of workspace' using errcode = '42501';
  end if;
  select count(*) into v_count from public.contacts ct
  where ct.workspace_id = p_workspace
    and ct.opt_in_status <> 'opted_out'
    and (v_pending or ct.opt_in_status = 'opted_in')
    and (v_type = 'all' or exists (select 1 from public.contact_tags x where x.contact_id = ct.id and x.tag_id = any(v_tags)));
  return v_count;
end $$;

-- Materialise recipients for a campaign (service role only).
create or replace function public.prepare_campaign_recipients(p_campaign uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  c public.campaigns%rowtype;
  v_type text;
  v_pending boolean;
  v_tags uuid[];
  v_total int;
begin
  select * into c from public.campaigns where id = p_campaign;
  if not found then raise exception 'campaign not found'; end if;
  v_type := coalesce(c.audience->>'type', 'all');
  v_pending := coalesce((c.audience->>'include_pending')::boolean, false);
  v_tags := coalesce(array(select jsonb_array_elements_text(coalesce(c.audience->'tag_ids','[]'::jsonb))::uuid), '{}');

  insert into public.campaign_recipients (campaign_id, workspace_id, contact_id, phone)
  select c.id, c.workspace_id, ct.id, ct.phone
  from public.contacts ct
  where ct.workspace_id = c.workspace_id
    and ct.opt_in_status <> 'opted_out'
    and (v_pending or ct.opt_in_status = 'opted_in')
    and (v_type = 'all' or exists (select 1 from public.contact_tags x where x.contact_id = ct.id and x.tag_id = any(v_tags)))
  on conflict (campaign_id, contact_id) do nothing;

  select count(*) into v_total from public.campaign_recipients where campaign_id = c.id;
  update public.campaigns set total_recipients = v_total where id = c.id;
  return v_total;
end $$;

-- Claim a batch of queued recipients for sending (service role only).
create or replace function public.claim_campaign_recipients(p_limit int default 50)
returns setof public.campaign_recipients
language plpgsql security definer set search_path = public as $$
begin
  return query
  update public.campaign_recipients cr set status = 'sending', attempts = cr.attempts + 1, claimed_at = now()
  where cr.id in (
    select r.id from public.campaign_recipients r
    join public.campaigns c on c.id = r.campaign_id
    where r.status = 'queued' and c.status = 'sending'
    order by r.created_at
    limit p_limit
    for update of r skip locked
  )
  returning cr.*;
end $$;

-- Dashboard KPIs + daily series (members).
create or replace function public.dashboard_stats(p_workspace uuid, p_days int default 14) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  since timestamptz := date_trunc('day', now()) - make_interval(days => greatest(p_days, 1) - 1);
  result jsonb;
begin
  if not public.is_workspace_member(p_workspace) then
    raise exception 'not a member of workspace' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'contacts_total',   (select count(*) from public.contacts where workspace_id = p_workspace),
    'contacts_opted_in',(select count(*) from public.contacts where workspace_id = p_workspace and opt_in_status = 'opted_in'),
    'contacts_new',     (select count(*) from public.contacts where workspace_id = p_workspace and created_at >= since),
    'open_conversations',(select count(*) from public.conversations where workspace_id = p_workspace and status = 'open'),
    'unread_conversations',(select count(*) from public.conversations where workspace_id = p_workspace and unread_count > 0),
    'campaigns_total',  (select count(*) from public.campaigns where workspace_id = p_workspace),
    'campaigns_active', (select count(*) from public.campaigns where workspace_id = p_workspace and status in ('sending','scheduled')),
    'outbound',  (select count(*) from public.messages where workspace_id = p_workspace and direction = 'outbound' and created_at >= since),
    'sent',      (select count(*) from public.messages where workspace_id = p_workspace and direction = 'outbound' and status in ('sent','delivered','read') and created_at >= since),
    'delivered', (select count(*) from public.messages where workspace_id = p_workspace and direction = 'outbound' and status in ('delivered','read') and created_at >= since),
    'read',      (select count(*) from public.messages where workspace_id = p_workspace and direction = 'outbound' and status = 'read' and created_at >= since),
    'failed',    (select count(*) from public.messages where workspace_id = p_workspace and direction = 'outbound' and status = 'failed' and created_at >= since),
    'inbound',   (select count(*) from public.messages where workspace_id = p_workspace and direction = 'inbound' and created_at >= since),
    'series', coalesce((
      select jsonb_agg(jsonb_build_object('date', to_char(d.day, 'YYYY-MM-DD'), 'sent', d.sent, 'delivered', d.delivered, 'read', d.read, 'failed', d.failed, 'inbound', d.inbound) order by d.day)
      from (
        select g.day,
          count(m.*) filter (where m.direction = 'outbound' and m.status in ('sent','delivered','read')) as sent,
          count(m.*) filter (where m.direction = 'outbound' and m.status in ('delivered','read')) as delivered,
          count(m.*) filter (where m.direction = 'outbound' and m.status = 'read') as read,
          count(m.*) filter (where m.direction = 'outbound' and m.status = 'failed') as failed,
          count(m.*) filter (where m.direction = 'inbound') as inbound
        from generate_series(since, date_trunc('day', now()), interval '1 day') as g(day)
        left join public.messages m on m.workspace_id = p_workspace and m.created_at >= g.day and m.created_at < g.day + interval '1 day'
        group by g.day
      ) d
    ), '[]'::jsonb)
  ) into result;
  return result;
end $$;

-- lock down service-only functions
revoke execute on function public.apply_message_status(text, text, timestamptz, text, text) from public, anon, authenticated;
revoke execute on function public.prepare_campaign_recipients(uuid) from public, anon, authenticated;
revoke execute on function public.claim_campaign_recipients(int) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.apply_message_status(text, text, timestamptz, text, text) to service_role;
grant execute on function public.prepare_campaign_recipients(uuid) to service_role;
grant execute on function public.claim_campaign_recipients(int) to service_role;
revoke execute on function public.campaign_audience_count(uuid, jsonb) from anon;
revoke execute on function public.dashboard_stats(uuid, int) from anon;

-- ───────────────────────── RLS ─────────────────────────
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.profiles enable row level security;
alter table public.whatsapp_accounts enable row level security;
alter table public.contacts enable row level security;
alter table public.tags enable row level security;
alter table public.contact_tags enable row level security;
alter table public.templates enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_recipients enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.automations enable row level security;
alter table public.webhook_events enable row level security;

-- workspaces
create policy ws_select on public.workspaces for select to authenticated using (public.is_workspace_member(id));
create policy ws_update on public.workspaces for update to authenticated using (public.is_workspace_admin(id)) with check (public.is_workspace_admin(id));

-- members
create policy wm_select on public.workspace_members for select to authenticated using (public.is_workspace_member(workspace_id));

-- profiles: self + co-members
create policy profiles_select on public.profiles for select to authenticated using (
  id = auth.uid() or exists (
    select 1 from public.workspace_members a join public.workspace_members b on a.workspace_id = b.workspace_id
    where a.user_id = auth.uid() and b.user_id = profiles.id)
);
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- whatsapp accounts: read-only for members, token column hidden
create policy wa_select on public.whatsapp_accounts for select to authenticated using (public.is_workspace_member(workspace_id));
revoke all on public.whatsapp_accounts from anon, authenticated;
grant select (id, workspace_id, waba_id, phone_number_id, display_phone_number, verified_name, quality_rating,
              messaging_limit_tier, name_status, status, last_error, connected_at, updated_at)
  on public.whatsapp_accounts to authenticated;

-- full CRUD for members
create policy contacts_all on public.contacts for all to authenticated
  using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy tags_all on public.tags for all to authenticated
  using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy contact_tags_all on public.contact_tags for all to authenticated
  using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy automations_all on public.automations for all to authenticated
  using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));

-- templates: read-only (writes go through the API)
create policy templates_select on public.templates for select to authenticated using (public.is_workspace_member(workspace_id));

-- campaigns: members read all; create/edit drafts; delete anything not currently sending
create policy campaigns_select on public.campaigns for select to authenticated using (public.is_workspace_member(workspace_id));
create policy campaigns_insert on public.campaigns for insert to authenticated
  with check (public.is_workspace_member(workspace_id) and status = 'draft');
create policy campaigns_update on public.campaigns for update to authenticated
  using (public.is_workspace_member(workspace_id) and status = 'draft')
  with check (public.is_workspace_member(workspace_id) and status = 'draft');
create policy campaigns_delete on public.campaigns for delete to authenticated
  using (public.is_workspace_member(workspace_id) and status <> 'sending');

create policy recipients_select on public.campaign_recipients for select to authenticated using (public.is_workspace_member(workspace_id));

-- conversations: read + update (status, assignment, unread reset)
create policy conversations_select on public.conversations for select to authenticated using (public.is_workspace_member(workspace_id));
create policy conversations_update on public.conversations for update to authenticated
  using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));

-- messages: read-only (sending goes through the API)
create policy messages_select on public.messages for select to authenticated using (public.is_workspace_member(workspace_id));

-- webhook_events: no policies → service role only

-- ───────────────────────── realtime ─────────────────────────
alter publication supabase_realtime add table public.messages, public.conversations, public.campaigns;
