-- Nudge — "skip already messaged" audiences + daily batch preview + import-order auto-advance.
-- audience JSON gains: exclude_messaged (boolean, default true). Manual tag audiences keep working.

-- Shared eligibility rule: a contact is "already messaged" if any campaign message to them is queued, sending, sent, delivered or read.
create or replace function public.audience_contacts(p_workspace uuid, p_audience jsonb)
returns setof public.contacts
language sql stable security definer set search_path = public as $$
  select ct.* from public.contacts ct
  where ct.workspace_id = p_workspace
    and ct.opt_in_status <> 'opted_out'
    and (coalesce((p_audience->>'include_pending')::boolean, false) or ct.opt_in_status = 'opted_in')
    and (coalesce(p_audience->>'type', 'all') = 'all'
         or exists (select 1 from public.contact_tags x
                    where x.contact_id = ct.id
                      and x.tag_id = any(coalesce(array(select jsonb_array_elements_text(coalesce(p_audience->'tag_ids', '[]'::jsonb))::uuid), '{}'))))
    and (coalesce((p_audience->>'exclude_messaged')::boolean, true) = false
         or not exists (select 1 from public.campaign_recipients r
                        where r.contact_id = ct.id
                          and r.status in ('queued', 'sending', 'sent', 'delivered', 'read')));
$$;

create or replace function public.campaign_audience_count(p_workspace uuid, p_audience jsonb) returns int
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_workspace_member(p_workspace) or auth.role() = 'service_role') then
    raise exception 'not a member of workspace' using errcode = '42501';
  end if;
  return (select count(*)::int from public.audience_contacts(p_workspace, p_audience));
end $$;

-- Daily batch preview: how many eligible contacts remain and how many days the daily cap needs.
create or replace function public.audience_batch_preview(p_workspace uuid, p_audience jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  eligible int;
  cap int;
begin
  if not (public.is_workspace_member(p_workspace) or auth.role() = 'service_role') then
    raise exception 'not a member of workspace' using errcode = '42501';
  end if;
  select count(*)::int into eligible from public.audience_contacts(p_workspace, p_audience);
  cap := public.effective_daily_cap(p_workspace);
  return jsonb_build_object(
    'eligible', eligible,
    'daily_cap', cap,
    'days', case when cap > 0 then ceil(eligible::numeric / cap)::int else null end
  );
end $$;

-- Materialise recipients in import order, so the daily quota advances through the list oldest-first.
create or replace function public.prepare_campaign_recipients(p_campaign uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  c public.campaigns%rowtype;
  v_total int;
begin
  select * into c from public.campaigns where id = p_campaign;
  if not found then raise exception 'campaign not found'; end if;

  insert into public.campaign_recipients (campaign_id, workspace_id, contact_id, phone, created_at)
  select c.id, c.workspace_id, ac.id, ac.phone, clock_timestamp()
  from (select * from public.audience_contacts(c.workspace_id, c.audience) order by created_at, id) ac
  on conflict (campaign_id, contact_id) do nothing;

  select count(*) into v_total from public.campaign_recipients where campaign_id = c.id;
  update public.campaigns set total_recipients = v_total where id = c.id;
  return v_total;
end $$;

revoke execute on function public.audience_contacts(uuid, jsonb) from public, anon;
grant execute on function public.audience_contacts(uuid, jsonb) to authenticated, service_role;
revoke execute on function public.audience_batch_preview(uuid, jsonb) from public, anon;
grant execute on function public.audience_batch_preview(uuid, jsonb) to authenticated, service_role;
