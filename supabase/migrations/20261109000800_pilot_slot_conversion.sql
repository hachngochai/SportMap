create index game_events_joined_for_request_idx on sportmap.game_events
  (game_id, player_id, schedule_revision, occurred_at, id)
  where kind = 'PlayerJoined';

create function sportmap_metrics.weekly_slot_conversion(country text, first_week date, weeks integer)
returns table (
  week_start date,
  requested bigint,
  observed_for_seven_days bigint,
  confirmed_within_seven_days bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if country is null or country !~ '^[A-Z]{2}$' or first_week is null or not isfinite(first_week)
    or extract(isodow from first_week) <> 1 or weeks is null or weeks not between 1 and 12 then
    raise exception 'Expected a country, an ISO Monday and 1 to 12 weeks' using errcode = '22023';
  end if;

  return query
  with requests as (
    select e.id, e.game_id, e.player_id, e.schedule_revision, e.occurred_at,
      date_trunc('week', e.occurred_at at time zone c.time_zone)::date as week,
      e.occurred_at + interval '168 hours' <= now() as observed
    from sportmap.pilot_game_classification m
    join sportmap.games g on g.id = m.game_id
    join sportmap.venues v on v.id = g.venue_id
    join sportmap.cities c on c.id = v.city_id and c.country_code = country
    join sportmap.game_events e on e.game_id = g.id and e.kind = 'SlotRequested'
    join auth.users player on player.id = e.player_id
    left join sportmap.player_profiles profile on profile.user_id = player.id
    left join auth.users host on host.id = g.host_user_id
    left join sportmap.player_profiles host_profile on host_profile.user_id = host.id
    where m.category = 'real' and g.status <> 'draft'
      and e.occurred_at <= now()
      and e.occurred_at >= (first_week::timestamp at time zone c.time_zone)
      and e.occurred_at < ((first_week + 7 * weeks)::timestamp at time zone c.time_zone)
      and not coalesce(profile.is_demo, false) and not coalesce(player.raw_app_meta_data ? 'qa_run', false)
      and not coalesce(host_profile.is_demo, false) and not coalesce(host.raw_app_meta_data ? 'qa_run', false)
  ), counts as (
    select r.week, count(*) as requested, count(*) filter (where r.observed) as observed,
      count(*) filter (where r.observed and exists (
        select from sportmap.game_events joined
        where joined.game_id = r.game_id and joined.player_id = r.player_id
          and joined.schedule_revision = r.schedule_revision and joined.kind = 'PlayerJoined'
          and joined.id > r.id and joined.occurred_at >= r.occurred_at
          and joined.occurred_at <= r.occurred_at + interval '168 hours'
      )) as confirmed
    from requests r group by r.week
  )
  select first_week + 7 * ordinal, coalesce(c.requested, 0), coalesce(c.observed, 0), coalesce(c.confirmed, 0)
  from generate_series(0, weeks - 1) as series(ordinal)
  left join counts c on c.week = first_week + 7 * ordinal
  order by ordinal;
end $$;

revoke all on function sportmap_metrics.weekly_slot_conversion(text,date,integer)
  from public, anon, authenticated, service_role, sportmap_discovery_reader;
grant execute on function sportmap_metrics.weekly_slot_conversion(text,date,integer) to sportmap_pilot_metrics_reader;
