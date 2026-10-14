-- Nudge — plans & usage limits
-- trial: 100 outbound messages (lifetime) + 50 contacts. pro: unlimited platform usage.

alter table public.workspaces
  add column if not exists plan text not null default 'trial' check (plan in ('trial', 'pro')),
  add column if not exists plan_updated_at timestamptz;

-- Clients may edit workspace settings, but never their own plan.
revoke update on public.workspaces from authenticated;
grant update (name, timezone, opt_out_keywords, opt_in_keywords, opt_out_reply, opt_in_reply)
  on public.workspaces to authenticated;

create or replace function public.plan_usage(p_workspace uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_plan text;
begin
  if not (public.is_workspace_member(p_workspace) or auth.role() = 'service_role') then
    raise exception 'not a member of workspace' using errcode = '42501';
  end if;
  select plan into v_plan from public.workspaces where id = p_workspace;
  return jsonb_build_object(
    'plan', v_plan,
    'messages_used', (select count(*) from public.messages
                      where workspace_id = p_workspace and direction = 'outbound' and status <> 'failed'),
    'messages_limit', case when v_plan = 'trial' then 100 else null end,
    'contacts_used', (select count(*) from public.contacts where workspace_id = p_workspace),
    'contacts_limit', case when v_plan = 'trial' then 50 else null end
  );
end $$;
revoke execute on function public.plan_usage(uuid) from anon;
grant execute on function public.plan_usage(uuid) to authenticated, service_role;

-- Contact cap on the trial plan (contacts created by inbound messages are always allowed).
create or replace function public.enforce_contact_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_plan text;
  v_count int;
begin
  if new.source = 'inbound' then return new; end if;
  select plan into v_plan from public.workspaces where id = new.workspace_id;
  if v_plan = 'trial' then
    select count(*) into v_count from public.contacts where workspace_id = new.workspace_id;
    if v_count >= 50 then
      raise exception 'PLAN_LIMIT_CONTACTS: The free trial includes up to 50 contacts. Upgrade to Pro for unlimited contacts.'
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_contacts_limit on public.contacts;
create trigger trg_contacts_limit before insert on public.contacts
for each row execute function public.enforce_contact_limit();
