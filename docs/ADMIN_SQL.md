# Admin SQL (run in Supabase → SQL Editor)

## Reset the free-trial limits (non-destructive)
Nothing is deleted — limits simply count from the reset moment on.

```sql
-- every workspace still on the trial
update public.workspaces set usage_reset_at = now() where plan = 'trial';

-- or one workspace only (by name)
update public.workspaces set usage_reset_at = now() where name ilike '%KP Travels%';
```

## Check usage
```sql
select w.name, w.plan, public.plan_usage(w.id) as usage from public.workspaces w;
```

## Switch a workspace between plans
```sql
update public.workspaces set plan = 'pro',   plan_updated_at = now() where name ilike '%KP Travels%';
update public.workspaces set plan = 'trial', plan_updated_at = now() where name ilike '%KP Travels%';
```
