-- Kynzora Reach — scheduler / keep-alive (run after the API is live)
-- Pings the API every 5 minutes so the Render free instance stays awake and
-- scheduled campaigns are picked up; prunes the webhook log daily.

create extension if not exists pg_net;
create extension if not exists pg_cron;

select cron.unschedule(jobid) from cron.job where jobname in ('reach-api-tick', 'reach-webhook-cleanup');

select cron.schedule(
  'reach-api-tick',
  '*/5 * * * *',
  $$ select net.http_get(url := 'https://whatsapp-api.kynzora.co/internal/tick', timeout_milliseconds := 60000) $$
);

select cron.schedule(
  'reach-webhook-cleanup',
  '17 3 * * *',
  $$ delete from public.webhook_events where received_at < now() - interval '14 days' $$
);
