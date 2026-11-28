-- AA time semantics: venue timezone, half-open start-time windows, 30-day horizon.
create function sportmap.valid_game_time_filter(filter jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare preset text; start_day date; end_day date; start_min integer;end_min integer;overnight boolean;
begin
 if filter is null then return true; end if;
 if jsonb_typeof(filter)<>'object' or filter->'version' is distinct from '1'::jsonb
  or not filter ?& array['version','preset','overnight'] or filter-array['version','preset','startDate','endDate','startMinute','endMinute','overnight']<>'{}'::jsonb
  or jsonb_typeof(filter->'overnight') is distinct from 'boolean' then return false; end if;
 preset:=filter->>'preset';if preset is null or preset not in ('upcoming','today','tomorrow','weekend','date','range') then return false; end if;
 if preset in ('date','range') then
  if jsonb_typeof(filter->'startDate') is distinct from 'string' or (filter->>'startDate') !~ '^\d{4}-\d{2}-\d{2}$' then return false; end if;
  start_day:=(filter->>'startDate')::date;
  if preset='range' then
   if jsonb_typeof(filter->'endDate') is distinct from 'string' or (filter->>'endDate') !~ '^\d{4}-\d{2}-\d{2}$' then return false; end if;
   end_day:=(filter->>'endDate')::date;if end_day<start_day or end_day-start_day>29 then return false; end if;
  elsif filter ? 'endDate' then return false; end if;
 elsif filter ?| array['startDate','endDate'] then return false; end if;
 overnight:=(filter->>'overnight')::boolean;
 if filter ? 'startMinute' or filter ? 'endMinute' then
  if jsonb_typeof(filter->'startMinute') is distinct from 'number' or jsonb_typeof(filter->'endMinute') is distinct from 'number' then return false; end if;
  if (filter->>'startMinute')::numeric<>trunc((filter->>'startMinute')::numeric) or (filter->>'endMinute')::numeric<>trunc((filter->>'endMinute')::numeric) then return false; end if;
  start_min:=(filter->>'startMinute')::int;end_min:=(filter->>'endMinute')::int;
  if start_min not between 0 and 1439 or end_min not between 0 and 1440 or start_min=end_min or overnight<>(end_min<start_min) then return false; end if;
 elsif overnight then return false; end if;
 return true;
exception when others then return false;
end $$;
create function sportmap.game_time_matches(starts timestamptz,zone text,anchor timestamptz,filter jsonb) returns boolean
language plpgsql stable set search_path='' as $$
declare local_start timestamp;day date;today date;first_day date;last_day date;minute int;start_min int;end_min int;
begin
 if not sportmap.valid_game_time_filter(filter) or starts<anchor or starts>=anchor+interval '720 hours' then return false; end if;
 if filter is null then return true; end if;
 local_start:=starts at time zone zone;day:=local_start::date;today:=(anchor at time zone zone)::date;
 if filter ? 'startMinute' then
  minute:=extract(hour from local_start)::int*60+extract(minute from local_start)::int;
  start_min:=(filter->>'startMinute')::int;end_min:=(filter->>'endMinute')::int;
  if (filter->>'overnight')::boolean then
   if minute>=start_min then null;elsif minute<end_min then day:=day-1;else return false;end if;
  elsif minute<start_min or minute>=end_min then return false;end if;
 end if;
 case filter->>'preset'
 when 'upcoming' then return true;
 when 'today' then first_day:=today;last_day:=today+1;
 when 'tomorrow' then first_day:=today+1;last_day:=today+2;
 when 'weekend' then first_day:=today+(6-extract(isodow from today)::int);last_day:=first_day+2;
 else first_day:=(filter->>'startDate')::date;last_day:=coalesce((filter->>'endDate')::date,first_day)+1;
  if first_day<today or first_day>today+30 or last_day>today+31 then return false;end if;
 end case;
 return day>=first_day and day<last_day;
exception when others then return false;
end $$;
revoke all on function sportmap.valid_game_time_filter(jsonb),sportmap.game_time_matches(timestamptz,text,timestamptz,jsonb) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function sportmap.valid_game_time_filter(jsonb),sportmap.game_time_matches(timestamptz,text,timestamptz,jsonb) to sportmap_discovery_reader;

create function sportmap.valid_weekly_availability(schedule jsonb) returns boolean language plpgsql stable set search_path='' as $$
declare item jsonb;day int;start_min int;end_min int;
begin
 if schedule is null then return true;end if;
 if jsonb_typeof(schedule)<>'object' or schedule->'version' is distinct from '1'::jsonb
  or not schedule ?& array['version','timeZone','flexible','intervals'] or schedule-array['version','timeZone','flexible','intervals']<>'{}'::jsonb
  or jsonb_typeof(schedule->'flexible') is distinct from 'boolean' or jsonb_typeof(schedule->'timeZone') is distinct from 'string'
  or not exists(select from pg_timezone_names where name=schedule->>'timeZone') or jsonb_typeof(schedule->'intervals') is distinct from 'array'
  or jsonb_array_length(schedule->'intervals')>28 then return false;end if;
 if (schedule->>'flexible')::boolean then return jsonb_array_length(schedule->'intervals')=0;end if;
 if jsonb_array_length(schedule->'intervals')=0 then return false;end if;
 for item in select * from jsonb_array_elements(schedule->'intervals') loop
  if jsonb_typeof(item)<>'object' or not item ?& array['day','start','end','overnight'] or item-array['day','start','end','overnight']<>'{}'::jsonb
   or jsonb_typeof(item->'day') is distinct from 'number' or jsonb_typeof(item->'start') is distinct from 'number' or jsonb_typeof(item->'end') is distinct from 'number' or jsonb_typeof(item->'overnight') is distinct from 'boolean'
   or (item->>'day')::numeric<>trunc((item->>'day')::numeric) or (item->>'start')::numeric<>trunc((item->>'start')::numeric) or (item->>'end')::numeric<>trunc((item->>'end')::numeric) then return false;end if;
  day:=(item->>'day')::int;start_min:=(item->>'start')::int;end_min:=(item->>'end')::int;
  if day not between 1 and 7 or start_min not between 0 and 1439 or end_min not between 0 and 1440 or start_min=end_min or (item->>'overnight')::boolean<>(end_min<start_min) then return false;end if;
 end loop;
 return true;
exception when others then return false;
end $$;
alter table sportmap.player_profiles add column weekly_availability jsonb;
alter table sportmap.player_profiles add constraint player_weekly_availability_check check(sportmap.valid_weekly_availability(weekly_availability));
revoke all on function sportmap.valid_weekly_availability(jsonb) from public,anon,authenticated,sportmap_discovery_reader;

create function sportmap.availability_overlap(first_schedule jsonb,second_schedule jsonb,anchor timestamptz default now()) returns text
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
revoke all on function sportmap.availability_overlap(jsonb,jsonb,timestamptz) from public,anon,authenticated,sportmap_discovery_reader;

create function public.sportmap_my_availability() returns jsonb language sql stable security definer set search_path='' as $$
 select weekly_availability from sportmap.player_profiles where user_id=auth.uid()
$$;
create function public.sportmap_save_discovery_profile_v4(
 target_city text,discovery_mode text,target_time text,target_style text,sport_ids text[],area_note text,
 nickname text,introduction text,sport_levels jsonb,target_cell text,sport_preferences jsonb,sport_domains jsonb,availability jsonb
)returns text language plpgsql security definer set search_path='' as $$
declare result text;
begin
 if auth.uid() is null or not sportmap.aa_profile_policy() then return 'forbidden';end if;
 if not sportmap.valid_weekly_availability(availability) then return 'invalid';end if;
 if (discovery_mode<>'hidden' and target_cell is null) or (target_cell is not null and not exists(
   select from sportmap.cities c where c.id=target_city and extensions.st_intersects(c.bounds,sportmap.play_cell_bounds(target_cell))
 ))then return 'invalid_area';end if;
 result:=public.sportmap_save_discovery_profile_v3(target_city,discovery_mode,target_time,target_style,sport_ids,area_note,nickname,introduction,sport_levels,target_cell,sport_preferences,sport_domains);
 if result='saved' then update sportmap.player_profiles set weekly_availability=availability where user_id=auth.uid();end if;
 return result;
end $$;
revoke all on function public.sportmap_my_availability(),public.sportmap_save_discovery_profile_v4(text,text,text,text,text[],text,text,text,jsonb,text,jsonb,jsonb,jsonb) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_my_availability(),public.sportmap_save_discovery_profile_v4(text,text,text,text,text[],text,text,text,jsonb,text,jsonb,jsonb,jsonb) to authenticated;

-- Capability activation remains an explicit release step after migration, QA and app rollout.
alter table sportmap.aa_capability add column domain_version integer not null default 1;
alter table sportmap.aa_capability add column time_version integer not null default 1;
create or replace function public.sportmap_aa_capability() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('version',version,'domainVersion',domain_version,'timeVersion',time_version,'ready',ready and profile_policy and domain_version=1 and time_version=1) from sportmap.aa_capability where singleton
$$;
grant execute on function public.sportmap_aa_capability() to anon,sportmap_discovery_reader;

create function public.sportmap_find_players_v4(
 country text,target_sport text,search_cell text,radius_km integer,target_level text default null,target_time text default null,target_style text default null,
 domain_filter jsonb default null,include_avatar boolean default false,overlap_only boolean default false
)returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;entry jsonb;own_schedule jsonb;schedule jsonb;overlap text;output jsonb:='[]';
begin
 if auth.uid() is null or not sportmap.aa_profile_policy() then return jsonb_build_object('status','forbidden');end if;
 select weekly_availability into own_schedule from sportmap.player_profiles where user_id=auth.uid();
 if overlap_only and own_schedule is null then return jsonb_build_object('status','invalid');end if;
 result:=public.sportmap_find_players_v3(country,target_sport,search_cell,radius_km,target_level,target_time,target_style,domain_filter,include_avatar);
 if result->>'status'<>'ok' then return result;end if;
 for entry in select * from jsonb_array_elements(result->'players') loop
  if entry->>'anonymous'='true' then
   if not overlap_only then output:=output||jsonb_build_array(entry);end if;
  else
   select p.weekly_availability into schedule from sportmap.player_profiles p where p.user_id=sportmap.aa_public_recipient(auth.uid(),(entry->>'id')::uuid,target_sport);
   overlap:=sportmap.availability_overlap(own_schedule,schedule);
   if not overlap_only or overlap='overlap' then output:=output||jsonb_build_array(entry||jsonb_build_object('availability',schedule,'scheduleMatch',overlap));end if;
  end if;
 end loop;
 return jsonb_set(result,'{players}',output);
end $$;
revoke all on function public.sportmap_find_players_v4(text,text,text,integer,text,text,text,jsonb,boolean,boolean) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_find_players_v4(text,text,text,integer,text,text,text,jsonb,boolean,boolean) to authenticated;

alter table sportmap.game_schedule_history add column sport_domain jsonb;
create function public.sportmap_my_editable_domain(target_game_id text) returns jsonb language sql stable security definer set search_path='' as $$
 select g.sport_domain from sportmap.games g where g.id=target_game_id and g.host_user_id=auth.uid()
 and exists(select from public.sportmap_editable_game(target_game_id))
$$;
create function public.sportmap_reschedule_game_v2(target_game_id text,expected_revision integer,target_venue_id text,local_start timestamp without time zone,game_domain jsonb)
returns text language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();game sportmap.games%rowtype;result text;changed_at timestamptz:=clock_timestamp();pair record;new_brief jsonb;
begin
 if actor is null or not sportmap.aa_profile_policy() then return 'forbidden';end if;
 select * into game from sportmap.games where id=target_game_id for update;
 if not found or game.host_user_id is distinct from actor then return 'forbidden';end if;
 if not sportmap.valid_sport_assessment(game.sport_id,game_domain,'game') then return 'invalid';end if;
 if game_domain is distinct from game.sport_domain and game_domain is null then return 'invalid';end if;
 result:=public.sportmap_reschedule_game(target_game_id,expected_revision,target_venue_id,local_start);
 if result not in ('unchanged','rescheduled') then return result;end if;
 if game_domain is not distinct from game.sport_domain then return result;end if;
 if result='unchanged' then
  -- Domain changes also invalidate confirmed participation, using the existing schedule revision protocol.
  insert into sportmap.game_schedule_history(game_id,revision,venue_id,starts_at,fee_minor,replaced_at,sport_domain)
   values(game.id,game.schedule_revision,game.venue_id,game.starts_at,game.fee_minor,changed_at,game.sport_domain);
  update sportmap.games set schedule_revision=schedule_revision+1 where id=game.id;
  update sportmap.participations set status=case when status in ('confirmed','needs_reconfirmation') then 'needs_reconfirmation' else 'schedule_changed' end,
   offer_expires_at=case when status in ('confirmed','needs_reconfirmation') then least(game.starts_at,changed_at+interval '24 hours') end
   where game_id=game.id and status in ('confirmed','needs_reconfirmation','pending','waitlisted','offered');
 else update sportmap.game_schedule_history set sport_domain=game.sport_domain where game_id=game.id and revision=game.schedule_revision;end if;
 new_brief:=game.brief;
 if game.sport_id in ('running','cycling') and game_domain is not null then
  for pair in select * from (values('distanceKm','distance_km'),('paceMin','pace_min'),('paceMax','pace_max'),('speedMin','speed_min'),('speedMax','speed_max')) mapping(domain_key,brief_key) loop
   if game_domain->'metrics' ? pair.domain_key then new_brief:=new_brief||jsonb_build_object(pair.brief_key,game_domain->'metrics'->pair.domain_key);end if;
  end loop;
 end if;
 update sportmap.games set sport_domain=game_domain,brief=new_brief where id=game.id;
 return 'rescheduled';
end $$;
revoke all on function public.sportmap_my_editable_domain(text),public.sportmap_reschedule_game_v2(text,integer,text,timestamp,jsonb) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_my_editable_domain(text),public.sportmap_reschedule_game_v2(text,integer,text,timestamp,jsonb) to authenticated;

create or replace function public.sportmap_public_player_profile(target_profile uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',coalesce(nullif(p.display_name,''),'SportMap'), 'bio',p.bio,
 'availability',p.weekly_availability,'city',c.name_vi,'time',p.play_time,'style',p.play_style,'trust',sportmap.trust_summary(p.user_id),
 'has_avatar',not p.is_demo and exists(select from sportmap.avatar_uploads a where a.owner_id=p.user_id and a.media_slot=0 and a.state='active' and a.share_in_finder),
 'sports',coalesce((select jsonb_agg(jsonb_build_object('id',ps.sport_id,'level',ps.skill_level,'preference',ps.preference,'assessments',ps.sport_domains) order by ps.sport_id)
 from sportmap.player_sports ps where ps.user_id=p.user_id),'[]'::jsonb))
 from sportmap.player_profiles p join sportmap.cities c on c.id=p.city_id
 where p.user_id=sportmap.aa_public_recipient(auth.uid(),target_profile)
$$;
notify pgrst,'reload schema';
