-- Nudge — multi-step automations (flows).
-- An automation = trigger + ordered steps. Steps: text | template | wait | tag | stop.
-- Each contact that matches gets an automation_run that the worker advances step by step.

-- ───────── automations: steps, triggers, guards ─────────
alter table public.automations
  add column if not exists steps jsonb not null default '[]'::jsonb,
  add column if not exists cooldown_hours int not null default 24 check (cooldown_hours between 0 and 720),
  -- null = always on; otherwise {"days":[1..7 ISO, Mon=1],"start":"09:00","end":"18:00"} in the workspace timezone
  add column if not exists business_hours jsonb,
  add column if not exists trigger_tag_id uuid references public.tags on delete set null;

alter table public.automations drop constraint if exists automations_trigger_type_check;
alter table public.automations add constraint automations_trigger_type_check
  check (trigger_type in ('keyword', 'welcome', 'tag_added'));

-- Backfill the existing single-reply automations as one-step flows.
update public.automations
set steps = case
  when response_type = 'template' and template_id is not null
    then jsonb_build_array(jsonb_build_object('type', 'template', 'template_id', template_id, 'variables', template_variables))
  when response_type = 'text' and response_text is not null and btrim(response_text) <> ''
    then jsonb_build_array(jsonb_build_object('type', 'text', 'text', response_text))
  else '[]'::jsonb
end
where steps = '[]'::jsonb;

-- ───────── runs (one per contact per automation while active) ─────────
create table if not exists public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  automation_id uuid not null references public.automations on delete cascade,
  contact_id uuid not null references public.contacts on delete cascade,
  step_index int not null default 0 check (step_index >= 0),
  status text not null default 'active' check (status in ('active', 'completed', 'cancelled', 'failed')),
  next_run_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- At most one active run per contact per automation.
create unique index if not exists automation_runs_one_active
  on public.automation_runs (automation_id, contact_id) where status = 'active';
create index if not exists automation_runs_due_idx
  on public.automation_runs (next_run_at) where status = 'active';
create index if not exists automation_runs_history_idx
  on public.automation_runs (automation_id, created_at desc);

alter table public.automation_runs enable row level security;
create policy automation_runs_select on public.automation_runs for select to authenticated
  using (public.is_workspace_member(workspace_id));
-- No client writes: runs are created and advanced only by the API/worker.

-- Cancel a contact's active runs (used on STOP / opt-out).
create or replace function public.cancel_automation_runs(p_contact uuid) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.automation_runs set status = 'cancelled', updated_at = now()
  where contact_id = p_contact and status = 'active';
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.cancel_automation_runs(uuid) from public, anon, authenticated;
grant execute on function public.cancel_automation_runs(uuid) to service_role;
