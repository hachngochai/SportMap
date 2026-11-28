create table sportmap.pilot_game_journeys (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null,
  country_code text not null,
  source text not null check (source in ('search','share')),
  started_at timestamptz not null default now(),
  week_start date not null,
  had_result boolean not null,
  game_id text references sportmap.games on delete cascade,
  opened_at timestamptz,
  requested_at timestamptz,
  schedule_revision integer,
  foreign key (player_id, country_code) references sportmap.pilot_player_enrolment on delete cascade,
  check ((game_id is null) = (opened_at is null)),
  check (source <> 'share' or game_id is not null),
  check ((requested_at is null) = (schedule_revision is null))
);
create index pilot_journeys_actor_idx on sportmap.pilot_game_journeys(player_id,country_code,started_at);
create index pilot_journeys_week_idx on sportmap.pilot_game_journeys(country_code,week_start);
create index pilot_journeys_expiry_idx on sportmap.pilot_game_journeys(started_at);
create unique index pilot_share_once on sportmap.pilot_game_journeys(player_id,country_code,game_id) where source = 'share';
alter table sportmap.pilot_game_journeys enable row level security;
revoke all on sportmap.pilot_game_journeys from public, anon, authenticated, service_role, sportmap_discovery_reader;

create function sportmap.pilot_real_game(game text, country text)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select from sportmap.pilot_game_classification cls
    join sportmap.games g on g.id = cls.game_id and g.status <> 'draft'
    join sportmap.venues v on v.id = g.venue_id and v.is_public
    join sportmap.cities c on c.id = v.city_id and c.country_code = country
    join auth.users host on host.id = g.host_user_id
    left join sportmap.player_profiles hp on hp.user_id = host.id
    where cls.category = 'real' and cls.game_id = game
      and not coalesce(hp.is_demo,false) and not coalesce(host.raw_app_meta_data ? 'qa_run',false)
  )
$$;

create function sportmap.lock_pilot_player(actor uuid, country text)
returns text language sql volatile set search_path = '' as $$
  select co.time_zone
  from sportmap.pilot_player_enrolment m
  join sportmap.countries co on co.code = m.country_code and co.pilot_journeys_enabled
  where m.user_id = actor and m.country_code = country and sportmap.enrolled_pilot_player(actor,country)
  for key share of m
$$;

create function public.sportmap_record_pilot_search(country text, game_ids text[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  zone_name text;
  journey uuid;
begin
  if actor is null or cardinality(game_ids) is null or cardinality(game_ids) > 50
    or exists (select from unnest(game_ids) id where char_length(id) > 80) then return null; end if;
  zone_name := sportmap.lock_pilot_player(actor,country);
  if zone_name is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:journey:' || actor::text,0));
  if (select count(*) from sportmap.pilot_game_journeys j
    where j.player_id = actor and j.country_code = country and j.source = 'search' and j.started_at > now() - interval '1 day') >= 30
    then return null; end if;
  insert into sportmap.pilot_game_journeys(player_id,country_code,source,week_start,had_result)
  values (actor,country,'search',date_trunc('week',now() at time zone zone_name)::date,
    exists (select from unnest(game_ids) id where sportmap.pilot_real_game(id,country)))
  returning id into journey;
  return journey;
end $$;

create function public.sportmap_record_pilot_game_step(country text, search_id uuid, target_game text, step text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  zone_name text;
  journey sportmap.pilot_game_journeys%rowtype;
  requested timestamptz;
  revision integer;
begin
  if actor is null or step is null or step not in ('open','request')
    or not sportmap.pilot_real_game(target_game,country) then return false; end if;
  zone_name := sportmap.lock_pilot_player(actor,country);
  if zone_name is null then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:journey:' || actor::text,0));

  if step = 'request' then
    select p.requested_at,g.schedule_revision into requested,revision
    from sportmap.participations p join sportmap.games g on g.id = p.game_id
    where p.game_id = target_game and p.player_id = actor and p.status in ('pending','waitlisted')
      and p.requested_at >= now() - interval '2 minutes';
    if not found then return false; end if;
  end if;

  if search_id is null then
    -- Share links carry only a coarse channel marker. Deduplicate per player/game.
    select * into journey from sportmap.pilot_game_journeys j
    where j.player_id = actor and j.country_code = country and j.source = 'share' and j.game_id = target_game;
    if not found then
      if (select count(*) from sportmap.pilot_game_journeys j
        where j.player_id = actor and j.country_code = country and j.source = 'share' and j.started_at > now() - interval '1 day') >= 20
        then return false; end if;
      insert into sportmap.pilot_game_journeys(player_id,country_code,source,week_start,had_result,game_id,opened_at)
      values (actor,country,'share',date_trunc('week',now() at time zone zone_name)::date,true,target_game,coalesce(requested,now()))
      returning * into journey;
    end if;
  else
    select * into journey from sportmap.pilot_game_journeys j
    where j.id = search_id and j.player_id = actor and j.country_code = country and j.source = 'search'
      and j.had_result and j.started_at > now() - interval '30 minutes'
      and (j.game_id is null or j.game_id = target_game);
    if not found then return false; end if;
    if journey.game_id is null then
      update sportmap.pilot_game_journeys set game_id = target_game, opened_at = coalesce(requested,now())
      where id = journey.id returning * into journey;
    end if;
  end if;

  if step = 'request' then
    if journey.opened_at is null or requested < journey.opened_at or requested > journey.opened_at + interval '24 hours'
      or exists (
        select from sportmap.pilot_game_journeys j where j.player_id = actor and j.game_id = target_game
          and j.requested_at = requested and j.schedule_revision = revision and j.id <> journey.id
      ) then return false; end if;
    update sportmap.pilot_game_journeys set requested_at = requested, schedule_revision = revision
    where id = journey.id and requested_at is null;
  end if;
  return true;
end $$;

create function sportmap_metrics.weekly_game_journeys(country text, first_week date, weeks integer)
returns table (
  week_start date, searches bigint, searches_with_results bigint, searches_with_detail bigint, searches_with_request bigint,
  share_opens bigint, share_requests bigint, share_attended bigint
) language plpgsql stable security definer set search_path = '' as $$
begin
  if country is null or country !~ '^[A-Z]{2}$' or first_week is null or not isfinite(first_week)
    or extract(isodow from first_week) <> 1 or weeks is null or weeks not between 1 and 12 then
    raise exception 'Expected a country, an ISO Monday and 1 to 12 weeks' using errcode = '22023';
  end if;
  return query
  with counts as (
    select j.week_start,
      count(*) filter (where j.source = 'search') as searches,
      count(*) filter (where j.source = 'search' and j.had_result) as results,
      count(*) filter (where j.source = 'search' and j.opened_at is not null) as details,
      count(*) filter (where j.source = 'search' and j.requested_at is not null) as requests,
      count(*) filter (where j.source = 'share') as shares,
      count(*) filter (where j.source = 'share' and j.requested_at is not null) as share_requests,
      count(*) filter (where j.source = 'share' and j.requested_at is not null and exists (
        select from sportmap.games g
        join sportmap.participations p on p.game_id = g.id and p.player_id = j.player_id and p.status = 'confirmed'
        join sportmap.attendance a on a.game_id = p.game_id and a.player_id = p.player_id and a.host_present and a.player_present
        where g.id = j.game_id and g.status = 'closed' and g.completed_at is not null and g.starts_at <= now()
          and g.schedule_revision = j.schedule_revision and p.requested_at = j.requested_at and g.starts_at > j.requested_at
      )) as share_attended
    from sportmap.pilot_game_journeys j
    where j.country_code = country and j.week_start >= first_week and j.week_start < first_week + 7 * weeks
      and j.started_at >= now() - interval '120 days'
      and sportmap.enrolled_pilot_player(j.player_id,country)
      and (j.game_id is null or sportmap.pilot_real_game(j.game_id,country))
    group by j.week_start
  )
  select first_week + 7 * n, coalesce(c.searches,0), coalesce(c.results,0), coalesce(c.details,0), coalesce(c.requests,0),
    coalesce(c.shares,0), coalesce(c.share_requests,0), coalesce(c.share_attended,0)
  from generate_series(0,weeks-1) n left join counts c on c.week_start = first_week + 7 * n
  order by n;
end $$;

-- Preserve the current job implementation and run retention under the same job role.
alter function public.sportmap_process_due_jobs() set schema sportmap;
revoke all on function sportmap.sportmap_process_due_jobs() from sportmap_jobs;
create function public.sportmap_process_due_jobs()
returns integer language plpgsql security definer set search_path = '' as $$
begin
  if not pg_try_advisory_xact_lock(hashtextextended('sportmap:due-jobs',0)) then return 0; end if;
  delete from sportmap.pilot_game_journeys where started_at < now() - interval '120 days';
  delete from sportmap.pilot_connection_attempts where invited_at < now() - interval '120 days';
  return sportmap.sportmap_process_due_jobs();
end $$;

revoke all on function sportmap.pilot_real_game(text,text), sportmap.lock_pilot_player(uuid,text),
  public.sportmap_record_pilot_search(text,text[]), public.sportmap_record_pilot_game_step(text,uuid,text,text),
  sportmap_metrics.weekly_game_journeys(text,date,integer), public.sportmap_process_due_jobs()
  from public, anon, authenticated, service_role, sportmap_discovery_reader;
grant execute on function public.sportmap_record_pilot_search(text,text[]),
  public.sportmap_record_pilot_game_step(text,uuid,text,text) to authenticated;
grant execute on function sportmap_metrics.weekly_game_journeys(text,date,integer) to sportmap_pilot_metrics_reader;
grant execute on function public.sportmap_process_due_jobs() to sportmap_jobs;
