-- Weekly availability uses half-open minute ranges starting at Monday 00:00.
create function sportmap.weekly_minute_ranges(schedule jsonb) returns int4multirange
language sql immutable strict set search_path='' as $$
  with intervals as (
    select (day - 1) * 1440 + start as lo,
           (day - 1) * 1440 + "end" + case when overnight then 1440 else 0 end as hi
      from jsonb_to_recordset(schedule->'intervals') as i(day int, start int, "end" int, overnight boolean)
  )
  select range_agg(int4range(lo + shift, hi + shift) * int4range(0,10080))
    from intervals cross join (values (0),(-10080)) as weeks(shift)
$$;
revoke all on function sportmap.weekly_minute_ranges(jsonb) from public,anon,authenticated,sportmap_discovery_reader;

create or replace function sportmap.availability_overlap(first_schedule jsonb, second_schedule jsonb, anchor timestamptz default now())
returns text language plpgsql stable set search_path='' as $$
declare
  first_zone text := first_schedule->>'timeZone';
  second_zone text := second_schedule->>'timeZone';
  first_minutes int4multirange;
  second_minutes int4multirange;
  shared int4multirange;
  window_start timestamptz := date_trunc('minute',anchor);
  window_end timestamptz := window_start + interval '168 hours';
  local_start timestamp;
  monday timestamp;
begin
  if first_schedule is null or second_schedule is null or not sportmap.valid_weekly_availability(first_schedule)
    or not sportmap.valid_weekly_availability(second_schedule) then return 'unknown'; end if;
  if (first_schedule->>'flexible')::boolean or (second_schedule->>'flexible')::boolean then return 'overlap'; end if;
  first_minutes := sportmap.weekly_minute_ranges(first_schedule);
  second_minutes := sportmap.weekly_minute_ranges(second_schedule);
  if first_zone = second_zone then
    shared := first_minutes * second_minutes;
    if isempty(shared) then return 'none'; end if;
    local_start := window_start at time zone first_zone;
    monday := date_trunc('week',local_start);
    if floor(extract(epoch from local_start-monday)/60)::int <@ shared then return 'overlap'; end if;
    -- Check actual instants for shared starts in this and the next calendar week.
    -- A DST gap may normalize a wall time. Only accept an exact round trip.
    if exists (
      select from unnest(shared) r cross join (values (0),(10080)) as weeks(shift)
      cross join lateral (select monday + (lower(r)+shift)*interval '1 minute' as wall) w
      cross join lateral (select w.wall at time zone first_zone as instant) u
      where u.instant >= window_start and u.instant < window_end and u.instant at time zone first_zone = w.wall
    ) then return 'overlap'; end if;
  end if;
  -- Across zones, and for a skipped or repeated local time, compare the same
  -- physical minute in both schedules. JSON intervals are decoded only once.
  if exists (
    select from generate_series(window_start,window_end-interval '1 minute',interval '1 minute') tick
    cross join lateral (select tick at time zone first_zone as a, tick at time zone second_zone as b) wall
    where ((extract(isodow from a)::int-1)*1440 + extract(hour from a)::int*60 + extract(minute from a)::int) <@ first_minutes
      and ((extract(isodow from b)::int-1)*1440 + extract(hour from b)::int*60 + extract(minute from b)::int) <@ second_minutes
  ) then return 'overlap'; end if;
  return 'none';
end $$;
