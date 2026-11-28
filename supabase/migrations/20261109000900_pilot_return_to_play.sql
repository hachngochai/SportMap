create function sportmap_metrics.weekly_return_to_play(country text, first_week date, weeks integer)
returns table (
  week_start date,
  first_time_players bigint,
  observed_for_thirty_days bigint,
  returned_within_thirty_days bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if country is null or country !~ '^[A-Z]{2}$' or first_week is null or not isfinite(first_week)
    or extract(isodow from first_week) <> 1 or weeks is null or weeks not between 1 and 12 then
    raise exception 'Expected a country, an ISO Monday and 1 to 12 weeks' using errcode = '22023';
  end if;

  return query
  with verified as (
    -- Multiple games at the same instant are one appearance for retention.
    select distinct on (p.player_id, g.starts_at) p.player_id, g.starts_at,
      date_trunc('week', g.starts_at at time zone c.time_zone)::date as week
    from sportmap.pilot_game_classification m
    join sportmap.games g on g.id = m.game_id
    join sportmap.venues v on v.id = g.venue_id
    join sportmap.cities c on c.id = v.city_id and c.country_code = country
    join sportmap.participations p on p.game_id = g.id and p.status = 'confirmed'
    join sportmap.attendance a on a.game_id = p.game_id and a.player_id = p.player_id
      and a.host_present is true and a.player_present is true
    join auth.users player on player.id = p.player_id
    left join sportmap.player_profiles profile on profile.user_id = player.id
    left join auth.users host on host.id = g.host_user_id
    left join sportmap.player_profiles host_profile on host_profile.user_id = host.id
    where m.category = 'real' and g.completed_at is not null and g.status = 'closed' and g.starts_at <= now()
      and not coalesce(profile.is_demo, false) and not coalesce(player.raw_app_meta_data ? 'qa_run', false)
      and not coalesce(host_profile.is_demo, false) and not coalesce(host.raw_app_meta_data ? 'qa_run', false)
    order by p.player_id, g.starts_at, g.id
  ), appearances as (
    -- Determine the first observed game from all available history in the country.
    select v.week, v.starts_at, row_number() over by_player as appearance,
      lead(v.starts_at) over by_player as next_start
    from verified v
    window by_player as (partition by v.player_id order by v.starts_at)
  ), counts as (
    select a.week, count(*) as first_time,
      count(*) filter (where a.starts_at + interval '720 hours' <= now()) as observed,
      count(*) filter (where a.starts_at + interval '720 hours' <= now()
        and a.next_start <= a.starts_at + interval '720 hours') as returned
    from appearances a
    where a.appearance = 1 and a.week >= first_week and a.week < first_week + 7 * weeks
    group by a.week
  )
  select first_week + 7 * ordinal, coalesce(c.first_time, 0), coalesce(c.observed, 0), coalesce(c.returned, 0)
  from generate_series(0, weeks - 1) as series(ordinal)
  left join counts c on c.week = first_week + 7 * ordinal
  order by ordinal;
end $$;

revoke all on function sportmap_metrics.weekly_return_to_play(text,date,integer)
  from public, anon, authenticated, service_role, sportmap_discovery_reader;
grant execute on function sportmap_metrics.weekly_return_to_play(text,date,integer) to sportmap_pilot_metrics_reader;
