alter table sportmap.countries add column pilot_fill_time_enabled boolean not null default false;

-- One sample per newly opened game. It contains no participant identifiers.
create table sportmap.pilot_fill_samples (
  game_id text primary key references sportmap.games on delete cascade,
  city_id text not null references sportmap.cities,
  schedule_revision integer not null,
  capacity integer not null check (capacity > 0),
  opened_at timestamptz not null,
  filled_at timestamptz check (filled_at >= opened_at)
);
alter table sportmap.pilot_fill_samples enable row level security;
revoke all on sportmap.pilot_fill_samples from public, anon, authenticated, service_role, sportmap_discovery_reader;

create function sportmap.capture_pilot_game_open()
returns trigger language plpgsql security definer set search_path = '' as $$
declare tick timestamptz := clock_timestamp();
begin
  if new.status <> 'open' or new.host_user_id is null or new.open_slots <= 0 or new.starts_at <= tick
    or (tg_op = 'UPDATE' and old.status <> 'draft') then return null; end if;
  insert into sportmap.pilot_fill_samples (game_id, city_id, schedule_revision, capacity, opened_at)
  select new.id, c.id, new.schedule_revision, new.open_slots, tick
  from sportmap.venues v
  join sportmap.cities c on c.id = v.city_id
  join sportmap.countries co on co.code = c.country_code and co.pilot_fill_time_enabled
  join auth.users host on host.id = new.host_user_id
  left join sportmap.player_profiles hp on hp.user_id = host.id
  where v.id = new.venue_id and v.is_public
    and not coalesce(hp.is_demo, false) and not coalesce(host.raw_app_meta_data ? 'qa_run', false)
  on conflict (game_id) do nothing;
  return null;
end $$;

create function sportmap.capture_pilot_game_fill()
returns trigger language plpgsql security definer set search_path = '' as $$
declare tick timestamptz := clock_timestamp();
begin
  if new.status <> 'confirmed' or (tg_op = 'UPDATE' and old.status = new.status) then return null; end if;
  update sportmap.pilot_fill_samples m set filled_at = tick
  from sportmap.games g, sportmap.cities c, sportmap.countries co
  where m.game_id = new.game_id and m.filled_at is null and g.id = m.game_id
    and g.schedule_revision = m.schedule_revision and g.status = 'open' and g.starts_at > tick
    and c.id = m.city_id and co.code = c.country_code and co.pilot_fill_time_enabled
    and m.capacity <= (
      select count(*) from sportmap.participations p
      join auth.users u on u.id = p.player_id
      left join sportmap.player_profiles pp on pp.user_id = u.id
      where p.game_id = m.game_id and p.status = 'confirmed' and p.player_id <> g.host_user_id
        and not coalesce(pp.is_demo, false) and not coalesce(u.raw_app_meta_data ? 'qa_run', false)
    );
  return null;
end $$;

create trigger pilot_capture_open after insert or update of status on sportmap.games
  for each row execute function sportmap.capture_pilot_game_open();
create trigger pilot_capture_fill after insert or update of status on sportmap.participations
  for each row when (new.status = 'confirmed') execute function sportmap.capture_pilot_game_fill();

create function sportmap_metrics.weekly_fill_time(country text, first_week date, weeks integer)
returns table (week_start date, tracked_games bigint, filled_games bigint, median_minutes double precision)
language plpgsql stable security definer set search_path = '' as $$
begin
  if country is null or country !~ '^[A-Z]{2}$' or first_week is null or not isfinite(first_week)
    or extract(isodow from first_week) <> 1 or weeks is null or weeks not between 1 and 12 then
    raise exception 'Expected a country, an ISO Monday and 1 to 12 weeks' using errcode = '22023';
  end if;

  return query
  with counts as (
    select date_trunc('week', m.opened_at at time zone c.time_zone)::date as week,
      count(*) as tracked, count(m.filled_at) as filled,
      percentile_cont(0.5) within group (order by (extract(epoch from m.filled_at - m.opened_at) / 60)::double precision) as median
    from sportmap.pilot_fill_samples m
    join sportmap.pilot_game_classification cls on cls.game_id = m.game_id and cls.category = 'real'
    join sportmap.games g on g.id = m.game_id
    join sportmap.cities c on c.id = m.city_id and c.country_code = country
    join auth.users host on host.id = g.host_user_id
    left join sportmap.player_profiles pp on pp.user_id = host.id
    where m.opened_at >= (first_week::timestamp at time zone c.time_zone)
      and m.opened_at < ((first_week + 7 * weeks)::timestamp at time zone c.time_zone)
      and not coalesce(pp.is_demo, false) and not coalesce(host.raw_app_meta_data ? 'qa_run', false)
    group by 1
  )
  select first_week + 7 * ordinal, coalesce(c.tracked, 0), coalesce(c.filled, 0), c.median
  from generate_series(0, weeks - 1) as series(ordinal)
  left join counts c on c.week = first_week + 7 * ordinal
  order by ordinal;
end $$;

revoke all on function sportmap.capture_pilot_game_open(), sportmap.capture_pilot_game_fill(),
  sportmap_metrics.weekly_fill_time(text,date,integer)
  from public, anon, authenticated, service_role, sportmap_discovery_reader, sportmap_pilot_metrics_reader;
grant execute on function sportmap_metrics.weekly_fill_time(text,date,integer) to sportmap_pilot_metrics_reader;
