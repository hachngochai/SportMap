create table sportmap.due_jobs_health (
  key boolean primary key default true check(key),
  last_completed_at timestamptz not null,
  duration_ms integer not null check(duration_ms>=0)
);
alter table sportmap.due_jobs_health enable row level security;
revoke all on sportmap.due_jobs_health from public,anon,authenticated,sportmap_discovery_reader;

create or replace function public.sportmap_process_due_jobs()
returns integer language plpgsql security definer set search_path='' as $$
declare
  started timestamptz:=clock_timestamp();
  completed timestamptz;
  reminders integer;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('sportmap:due-jobs',0)) then return 0; end if;
  delete from sportmap.pilot_game_journeys where started_at < now() - interval '120 days';
  delete from sportmap.pilot_connection_attempts where invited_at < now() - interval '120 days';
  update sportmap.avatar_uploads set state='retired',retired_at=now()
  where media_slot=5 and state='active' and group_review='pending' and created_at<=now()-interval '7 days';
  perform sportmap.refresh_group_calendars();
  reminders:=sportmap.sportmap_process_due_jobs();
  completed:=clock_timestamp();
  insert into sportmap.due_jobs_health(key,last_completed_at,duration_ms)
  values(true,completed,greatest(0,(extract(epoch from completed-started)*1000)::int))
  on conflict(key) do update set last_completed_at=excluded.last_completed_at,duration_ms=excluded.duration_ms;
  return reminders;
end
$$;

create function public.sportmap_admin_operations(target_country text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  enabled sportmap.countries%rowtype;
begin
  if not public.sportmap_is_admin() then raise insufficient_privilege using message='Admin access required'; end if;
  select * into enabled from sportmap.countries c where c.code=target_country and c.session_locations_enabled;
  if not found then return null; end if;
  return jsonb_build_object(
    'canModerate',exists(select from sportmap.moderators m where m.country_code=target_country and m.user_id=auth.uid()),
    'venues',(select jsonb_build_object('pending',count(*),'aged',count(*) filter(where p.created_at<=now()-interval '48 hours'),
      'oldest',min(p.created_at),'unassigned',count(*) filter(where c.country_code is null))
      from sportmap.venue_proposals p left join sportmap.venues loc on loc.id=coalesce(p.venue_id,p.session_venue_id)
      left join sportmap.cities c on c.id=loc.city_id
      where p.status='pending' and (c.country_code=target_country or c.country_code is null)),
    'reports',(select count(*) from sportmap.safety_reports r where r.country_code=target_country and r.status='pending'),
    'attendanceCases',(select count(*) from sportmap.attendance_cases a join sportmap.games g on g.id=a.game_id
      join sportmap.venues v on v.id=g.venue_id join sportmap.cities c on c.id=v.city_id
      where c.country_code=target_country and a.resolution is null),
    'groupCalendarDue',(select count(*) from sportmap.sport_groups s
      join sportmap.venues v on v.id=s.venue_id and v.is_public
      join sportmap.cities c on c.id=v.city_id and c.country_code=target_country
      where enabled.core_features_enabled and enabled.sport_groups_enabled
        and s.schedule_version>0 and s.calendar_refresh_after<=now()
        and not exists(select from sportmap.account_restrictions a where a.user_id=s.owner_id)),
    'lastDueRun',(select jsonb_build_object('at',h.last_completed_at,'ms',h.duration_ms) from sportmap.due_jobs_health h where h.key),
    'email',(select jsonb_build_object('enabled',enabled.session_email_enabled,
      'due',count(*) filter(where o.status='pending' and o.next_attempt_at<=now() or o.status='sending' and o.lease_until<=now()),
      'retrying',count(*) filter(where o.status='pending' and o.attempts>0),
      'sending',count(*) filter(where o.status='sending' and o.lease_until>now()),
      'failed',count(*) filter(where o.status='failed'),
      'oldestPending',min(o.created_at) filter(where o.status in ('pending','sending')))
      from sportmap.session_email_outbox o join sportmap.games g on g.id=o.game_id
      join sportmap.venues v on v.id=g.venue_id join sportmap.cities c on c.id=v.city_id and c.country_code=target_country)
  );
end
$$;

revoke all on function public.sportmap_admin_operations(text) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_admin_operations(text) to authenticated;
notify pgrst,'reload schema';
