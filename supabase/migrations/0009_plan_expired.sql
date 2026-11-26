-- Nudge — expired plans. A workspace can be 'expired': it keeps its data but cannot send messages.
alter table public.workspaces drop constraint if exists workspaces_plan_check;
alter table public.workspaces add constraint workspaces_plan_check check (plan in ('trial', 'pro', 'expired'));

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
    'messages_limit', case when v_plan = 'trial' then 100 when v_plan = 'expired' then 0 else null end,
    'contacts_used', (select count(*) from public.contacts where workspace_id = p_workspace and created_at >= v_since),
    'contacts_limit', case when v_plan = 'trial' then 50 when v_plan = 'expired' then 0 else null end
  );
end $$;
