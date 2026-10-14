-- Nudge — admin "usage reset" for trial limits (non-destructive).
-- Trial limits count only contacts/messages created on/after workspaces.usage_reset_at.
-- Reset a workspace manually:  update public.workspaces set usage_reset_at = now() where id = '<workspace uuid>';

alter table public.workspaces add column if not exists usage_reset_at timestamptz;

create or replace function public.plan_usage(p_workspace uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_plan text;
  v_since timestamptz;
begin
  if not (public.is_workspace_member(p_workspace) or auth.role() = 'service_role') then
    raise exception 'not a member of workspace' using errcode = '42501';
  end if;
  select plan, coalesce(usage_reset_at, '-infinity') into v_plan, v_since from public.workspaces where id = p_workspace;
  return jsonb_build_object(
    'plan', v_plan,
    'messages_used', (select count(*) from public.messages
                      where workspace_id = p_workspace and direction = 'outbound' and status <> 'failed' and created_at >= v_since),
    'messages_limit', case when v_plan = 'trial' then 100 else null end,
    'contacts_used', (select count(*) from public.contacts where workspace_id = p_workspace and created_at >= v_since),
    'contacts_limit', case when v_plan = 'trial' then 50 else null end
  );
end $$;

create or replace function public.enforce_contact_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_plan text;
  v_since timestamptz;
  v_count int;
begin
  if new.source = 'inbound' then return new; end if;
  select plan, coalesce(usage_reset_at, '-infinity') into v_plan, v_since from public.workspaces where id = new.workspace_id;
  if v_plan = 'trial' then
    select count(*) into v_count from public.contacts where workspace_id = new.workspace_id and created_at >= v_since;
    if v_count >= 50 then
      raise exception 'PLAN_LIMIT_CONTACTS: The free trial includes up to 50 contacts. Upgrade to Pro for unlimited contacts.'
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

-- Reset the limits of every current workspace that is still on the trial plan.
update public.workspaces set usage_reset_at = now() where plan = 'trial';
