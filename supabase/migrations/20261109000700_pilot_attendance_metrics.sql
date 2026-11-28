-- An operator classifies a game after matching it to the approved pilot.
-- No source marker is inferred from a title, an account ID or a missing flag.
create table sportmap.pilot_game_classification (
  game_id text primary key references sportmap.games(id) on delete cascade,
  category text not null check (category in ('real','demo','qa'))
);
alter table sportmap.pilot_game_classification enable row level security;
revoke all on sportmap.pilot_game_classification from public, anon, authenticated, service_role, sportmap_discovery_reader;

do $$
begin
  if not exists (select from pg_catalog.pg_roles where rolname = 'sportmap_pilot_metrics_reader') then
    create role sportmap_pilot_metrics_reader nologin;
  end if;
end $$;
create schema sportmap_metrics;
revoke all on schema sportmap_metrics from public;
grant usage on schema sportmap_metrics to sportmap_pilot_metrics_reader;

create function sportmap_metrics.weekly_attendance(country text, first_week date, weeks integer)
returns table (
  week_start date,
  real_games bigint,
  demo_games bigint,
  qa_games bigint,
  unclassified_games bigint,
  excluded_real_games bigint,
  cancelled_games bigint,
  confirmed_slots bigint,
  attended bigint,
  absent bigint,
  unresolved bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if country is null or country !~ '^[A-Z]{2}$' or first_week is null or not isfinite(first_week)
    or extract(isodow from first_week) <> 1 or weeks is null or weeks not between 1 and 12 then
    raise exception 'Expected a country, an ISO Monday and 1 to 12 weeks' using errcode = '22023';
  end if;
  return query
  with game_rows as (
    select g.id, g.status, g.completed_at, m.category,
      date_trunc('week', g.starts_at at time zone c.time_zone)::date as week,
      not (coalesce(profile.is_demo, false) or coalesce(u.raw_app_meta_data ? 'qa_run', false)) as eligible_host
    from sportmap.games g
    join sportmap.venues v on v.id = g.venue_id
    join sportmap.cities c on c.id = v.city_id and c.country_code = country
    left join sportmap.pilot_game_classification m on m.game_id = g.id
    left join sportmap.player_profiles profile on profile.user_id = g.host_user_id
    left join auth.users u on u.id = g.host_user_id
    where g.status <> 'draft' and g.starts_at <= now()
      and g.starts_at >= (first_week::timestamp at time zone c.time_zone)
      and g.starts_at < ((first_week + 7 * weeks)::timestamp at time zone c.time_zone)
  ), game_counts as (
    select g.week,
      count(*) filter (where g.category = 'real' and g.eligible_host) as real_games,
      count(*) filter (where g.category = 'demo') as demo_games,
      count(*) filter (where g.category = 'qa') as qa_games,
      count(*) filter (where g.category is null) as unclassified_games,
      count(*) filter (where g.category = 'real' and not g.eligible_host) as excluded_real_games,
      count(*) filter (where g.category = 'real' and g.eligible_host and g.status = 'cancelled') as cancelled_games
    from game_rows g group by g.week
  ), slot_counts as (
    select g.week, count(*) as confirmed_slots,
      count(*) filter (where a.host_present is true and a.player_present is true) as attended,
      count(*) filter (where a.host_present is false and a.player_present is false) as absent
    from game_rows g
    join sportmap.participations p on p.game_id = g.id and p.status = 'confirmed'
    join auth.users u on u.id = p.player_id
    left join sportmap.player_profiles profile on profile.user_id = p.player_id
    left join sportmap.attendance a on a.game_id = g.id and a.player_id = p.player_id
    where g.category = 'real' and g.eligible_host and g.completed_at is not null and g.status = 'closed'
      and not coalesce(profile.is_demo, false) and not coalesce(u.raw_app_meta_data ? 'qa_run', false)
    group by g.week
  )
  select first_week + 7 * ordinal,
    coalesce(g.real_games, 0), coalesce(g.demo_games, 0), coalesce(g.qa_games, 0),
    coalesce(g.unclassified_games, 0), coalesce(g.excluded_real_games, 0), coalesce(g.cancelled_games, 0),
    coalesce(s.confirmed_slots, 0), coalesce(s.attended, 0), coalesce(s.absent, 0),
    coalesce(s.confirmed_slots - s.attended - s.absent, 0)
  from generate_series(0, weeks - 1) as series(ordinal)
  left join game_counts g on g.week = first_week + 7 * ordinal
  left join slot_counts s on s.week = g.week
  order by ordinal;
end $$;

revoke all on function sportmap_metrics.weekly_attendance(text,date,integer)
  from public, anon, authenticated, service_role, sportmap_discovery_reader;
grant execute on function sportmap_metrics.weekly_attendance(text,date,integer) to sportmap_pilot_metrics_reader;
