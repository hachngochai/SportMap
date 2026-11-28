-- Run as postgres in the dedicated hosted Supabase project.
-- The SQL job switches to the existing least-privilege SportMap job role.
begin;

create extension if not exists pg_cron;
grant sportmap_jobs to postgres;
select cron.schedule(
  'sportmap-due-jobs',
  '* * * * *',
  'set local role sportmap_jobs; select public.sportmap_process_due_jobs();'
);

-- Counters and user-submitted tickets have different retention policies.
select cron.schedule(
  'sportmap-feedback-limits',
  '15 3 * * *',
  'set local role sportmap_jobs; select public.sportmap_purge_feedback_limits();'
);

-- Set sportmap.feedback_retention_days in the deployment session only
-- after the retention period for tickets and attachments has been approved.
do $$
declare retention_days integer := nullif(current_setting('sportmap.feedback_retention_days',true),'')::integer;
begin
  if retention_days is null then return; end if;
  if retention_days not between 7 and 730 then raise invalid_parameter_value; end if;
  perform cron.schedule('sportmap-feedback-retention','30 3 * * *',
    format('select sportmap.v6_purge_feedback(%s);',retention_days));
end $$;

commit;
