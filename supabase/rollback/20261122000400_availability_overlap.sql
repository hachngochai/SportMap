begin;
create or replace function sportmap.availability_overlap(first_schedule jsonb,second_schedule jsonb,anchor timestamptz default now()) returns text
language plpgsql stable set search_path='' as $$
declare instant timestamptz;first_local timestamp;second_local timestamp;
begin
 if first_schedule is null or second_schedule is null then return 'unknown';end if;
 if not sportmap.valid_weekly_availability(first_schedule) or not sportmap.valid_weekly_availability(second_schedule) then return 'unknown';end if;
 if (first_schedule->>'flexible')::boolean or (second_schedule->>'flexible')::boolean then return 'overlap';end if;
 -- Convert each weekly interval into UTC minute instants for the next seven days.
 -- No invented hours for legacy presets; separate timezone/DST conversion for each schedule.
 if exists(
  select from generate_series(date_trunc('minute',anchor),date_trunc('minute',anchor)+interval '7 days'-interval '1 minute',interval '1 minute') tick
  where exists(select from jsonb_array_elements(first_schedule->'intervals') i where
   case when (i->>'overnight')::boolean then
    (extract(isodow from tick at time zone (first_schedule->>'timeZone'))::int=(i->>'day')::int and (tick at time zone (first_schedule->>'timeZone'))::time>=time '00:00'+(i->>'start')::int*interval '1 minute')
    or (extract(isodow from tick at time zone (first_schedule->>'timeZone'))::int=((i->>'day')::int%7)+1 and (tick at time zone (first_schedule->>'timeZone'))::time<time '00:00'+(i->>'end')::int*interval '1 minute')
   else extract(isodow from tick at time zone (first_schedule->>'timeZone'))::int=(i->>'day')::int
    and extract(hour from tick at time zone (first_schedule->>'timeZone'))*60+extract(minute from tick at time zone (first_schedule->>'timeZone'))>=(i->>'start')::int
    and extract(hour from tick at time zone (first_schedule->>'timeZone'))*60+extract(minute from tick at time zone (first_schedule->>'timeZone'))<(i->>'end')::int end)
  and exists(select from jsonb_array_elements(second_schedule->'intervals') i where
   case when (i->>'overnight')::boolean then
    (extract(isodow from tick at time zone (second_schedule->>'timeZone'))::int=(i->>'day')::int and (tick at time zone (second_schedule->>'timeZone'))::time>=time '00:00'+(i->>'start')::int*interval '1 minute')
    or (extract(isodow from tick at time zone (second_schedule->>'timeZone'))::int=((i->>'day')::int%7)+1 and (tick at time zone (second_schedule->>'timeZone'))::time<time '00:00'+(i->>'end')::int*interval '1 minute')
   else extract(isodow from tick at time zone (second_schedule->>'timeZone'))::int=(i->>'day')::int
    and extract(hour from tick at time zone (second_schedule->>'timeZone'))*60+extract(minute from tick at time zone (second_schedule->>'timeZone'))>=(i->>'start')::int
    and extract(hour from tick at time zone (second_schedule->>'timeZone'))*60+extract(minute from tick at time zone (second_schedule->>'timeZone'))<(i->>'end')::int end)
 )then return 'overlap';end if;
 return 'none';
end $$;

drop function sportmap.weekly_minute_ranges(jsonb);
commit;
