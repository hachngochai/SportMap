alter table sportmap.sport_groups
  add column schedule_version integer not null default 0 check(schedule_version>=0),
  add column calendar_refresh_after timestamptz;
create index sport_groups_calendar_refresh_idx on sportmap.sport_groups(calendar_refresh_after,id) where schedule_version>0;
alter table sportmap.sport_group_occurrences
  add column edit_version integer not null default 0 check(edit_version>=0),
  add column explicit_change boolean not null default false;

create table sportmap.group_schedule_versions (
  group_id uuid not null references sportmap.sport_groups on delete cascade,
  version integer not null check(version>0),
  effective_on date not null,
  weekdays integer[] not null check(cardinality(weekdays) between 1 and 7 and weekdays<@array[1,2,3,4,5,6,7]),
  local_time time not null check(local_time<time '24:00'),
  ends_on date check(ends_on is null or ends_on>=effective_on),
  changed_at timestamptz not null default clock_timestamp(),
  primary key(group_id,version)
);

create table sportmap.group_occurrence_schedule_history (
  occurrence_id uuid not null references sportmap.sport_group_occurrences on delete cascade,
  version integer not null check(version>=0),
  starts_at timestamptz not null,
  change_reason text not null,
  changed_at timestamptz not null default clock_timestamp(),
  primary key(occurrence_id,version)
);

alter table sportmap.group_schedule_versions enable row level security;
alter table sportmap.group_occurrence_schedule_history enable row level security;
revoke all on sportmap.group_schedule_versions,sportmap.group_occurrence_schedule_history
  from public,anon,authenticated,sportmap_discovery_reader;

alter table sportmap.user_notifications drop constraint user_notifications_kind_check;
alter table sportmap.user_notifications add constraint user_notifications_kind_check
  check(kind in ('reminder','direct_message','game_message','intent_converted','attendance','report_reviewed',
    'team_invite','team_match','pickleball_pair_released','activity_left_early','cycling_review_requested','cycling_review_decided',
    'session_expense_changed','session_expense_disputed','group_schedule_changed'));

create function sportmap.can_schedule_group(g sportmap.sport_groups,actor uuid)
returns boolean language sql stable set search_path='' as $$
  select actor=g.owner_id or exists(select from sportmap.sport_group_members m
    where m.group_id=g.id and m.user_id=actor and m.approved and m.can_schedule
      and not sportmap.group_blocked(actor,g.owner_id))
$$;

create function sportmap.upcoming_group_dates(g sportmap.sport_groups,zone text,now_at timestamptz)
returns table(anchor date,starts_at timestamptz)
language sql stable set search_path='' as $$
  select d.day,stamp.at
  from (select (now_at at time zone zone)::date+n as day from generate_series(0,28) n) d
  left join lateral (select s.weekdays,s.local_time,s.ends_on
    from sportmap.group_schedule_versions s where s.group_id=g.id and s.effective_on<=d.day order by s.version desc limit 1) entry on true
  cross join lateral (select d.day+coalesce(entry.local_time,g.local_time) wall) bounds
  cross join lateral (select bounds.wall at time zone zone at) stamp
  where extract(isodow from d.day)::int=any(coalesce(entry.weekdays,array[g.weekday]))
    and (entry.ends_on is null or d.day<=entry.ends_on) and stamp.at>now_at
    and (stamp.at at time zone zone)=bounds.wall
$$;

create function sportmap.fill_group_calendar(g sportmap.sport_groups,zone text,now_at timestamptz)
returns integer language plpgsql set search_path='' as $$
declare changes integer;
begin
  insert into sportmap.sport_group_occurrences(group_id,local_date,starts_at)
  select g.id,d.anchor,d.starts_at from sportmap.upcoming_group_dates(g,zone,now_at) d
  where not exists(select from sportmap.sport_group_occurrences x
    left join sportmap.games live on live.id=x.game_id
    where x.group_id=g.id and x.local_date<>d.anchor and not x.cancelled
      and coalesce(live.status,'open')<>'cancelled' and coalesce(live.starts_at,x.starts_at)=d.starts_at)
  order by d.anchor on conflict(group_id,local_date) do nothing;
  get diagnostics changes=row_count;
  update sportmap.sport_groups s set calendar_refresh_after=now_at+interval '12 hours' where s.id=g.id and s.schedule_version>0;
  return changes;
end
$$;

create function sportmap.adjust_group_occurrence(g sportmap.sport_groups,occ sportmap.sport_group_occurrences,
  replacement timestamptz,reason text,is_explicit boolean)
returns text language plpgsql set search_path='' as $$
declare
  live sportmap.games%rowtype;
  previous_start timestamptz;
  tick timestamptz:=clock_timestamp();
begin
  if occ.cancelled then return case when replacement is null then 'unchanged' else 'unavailable' end; end if;
  if occ.game_id is not null then
    select * into live from sportmap.games x where x.id=occ.game_id for update;
    if live.status not in ('open','closed') then return 'unavailable'; end if;
  end if;
  previous_start:=coalesce(live.starts_at,occ.starts_at);
  if previous_start<=tick or replacement<=tick then return 'unavailable'; end if;
  if replacement=previous_start then return 'unchanged'; end if;
  if replacement is not null and exists(select from sportmap.sport_group_occurrences x
    left join sportmap.games actual on actual.id=x.game_id
    where x.group_id=g.id and x.id<>occ.id and not x.cancelled and coalesce(actual.status,'open')<>'cancelled'
      and coalesce(actual.starts_at,x.starts_at)=replacement) then return 'conflict'; end if;

  insert into sportmap.group_occurrence_schedule_history(occurrence_id,version,starts_at,change_reason)
    values(occ.id,occ.edit_version,previous_start,reason);
  if live.id is null then
    insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
      select r.user_id,'group_schedule_changed','/groups/'||g.id,
        'group-occurrence:'||occ.id||':'||(occ.edit_version+1)||':'||r.user_id
      from sportmap.sport_group_rsvps r where r.occurrence_id=occ.id and r.user_id<>g.owner_id
        and not sportmap.group_blocked(r.user_id,g.owner_id)
      on conflict do nothing;
  elsif replacement is not null then
    if live.status<>'open' then raise sqlstate 'SM539'; end if;
    insert into sportmap.game_schedule_history(game_id,revision,venue_id,starts_at,fee_minor,replaced_at,sport_domain)
      values(live.id,live.schedule_revision,live.venue_id,live.starts_at,live.fee_minor,tick,live.sport_domain);
    update sportmap.games x set starts_at=replacement,schedule_revision=live.schedule_revision+1 where x.id=live.id;
    update sportmap.participations p
      set status=case when p.status in ('confirmed','needs_reconfirmation') then 'needs_reconfirmation' else 'schedule_changed' end,
        offer_expires_at=case when p.status in ('confirmed','needs_reconfirmation') then least(replacement,tick+interval '24 hours') end
      where p.game_id=live.id and p.status in ('pending','confirmed','needs_reconfirmation','waitlisted','offered');
  end if;
  update sportmap.sport_group_occurrences o set edit_version=o.edit_version+1,
    starts_at=coalesce(replacement,o.starts_at),cancelled=replacement is null,explicit_change=o.explicit_change or is_explicit
    where o.id=occ.id;
  delete from sportmap.sport_group_rsvps where occurrence_id=occ.id;
  return 'saved';
exception when sqlstate 'SM539' then return 'unavailable';
end
$$;

create function public.sportmap_group_calendar(country text,target_group uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.sport_groups%rowtype;
  latest sportmap.group_schedule_versions%rowtype;
  zone_name text;
  local_today date;
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(country) is distinct from 1 then return null; end if;
  select s.* into g from sportmap.sport_groups s
    join sportmap.group_catalog(country) c on c.venue_id=s.venue_id and c.sport_id=s.sport_id where s.id=target_group;
  if not found or (g.owner_id<>actor and (sportmap.group_blocked(actor,g.owner_id) or not exists(
    select from sportmap.sport_group_members m where m.group_id=g.id and m.user_id=actor and m.approved))) then return null; end if;
  select c.zone into zone_name from sportmap.group_catalog(country) c where c.venue_id=g.venue_id and c.sport_id=g.sport_id;
  local_today:=(now() at time zone zone_name)::date;
  select * into latest from sportmap.group_schedule_versions s where s.group_id=g.id and s.version=g.schedule_version;
  return jsonb_build_object('version',g.schedule_version,'today',local_today,'timeZone',zone_name,
    'canEdit',sportmap.can_schedule_group(g,actor),'weekdays',coalesce(latest.weekdays,array[g.weekday]),
    'time',to_char(coalesce(latest.local_time,g.local_time),'HH24:MI'),
    'effectiveOn',coalesce(latest.effective_on,local_today),'endsOn',latest.ends_on,
    'events',(select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'version',o.edit_version,
      'startsAt',coalesce(live.starts_at,o.starts_at),'localDate',to_char(coalesce(live.starts_at,o.starts_at) at time zone zone_name,'YYYY-MM-DD'),
      'localTime',to_char(coalesce(live.starts_at,o.starts_at) at time zone zone_name,'HH24:MI'),'explicit',o.explicit_change,
      'reason',(select h.change_reason from sportmap.group_occurrence_schedule_history h where h.occurrence_id=o.id order by h.version desc limit 1),
      'gameRevision',live.schedule_revision,'cancelled',o.cancelled or coalesce(live.status='cancelled',false))
      order by coalesce(live.starts_at,o.starts_at),o.id),'[]'::jsonb)
      from sportmap.sport_group_occurrences o left join sportmap.games live on live.id=o.game_id
      where o.group_id=g.id and coalesce(live.starts_at,o.starts_at)>now()));
end
$$;

create function public.sportmap_save_group_series(country text,target_group uuid,expected_version integer,request_id uuid,
  from_day date,days integer[],start_time time,end_day date)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.sport_groups%rowtype;
  old sportmap.session_write_receipts%rowtype;
  occ sportmap.sport_group_occurrences%rowtype;
  zone_name text;
  new_time timestamptz;
  now_at timestamptz:=clock_timestamp();
  outcome text;
  ordered_days integer[];
  digest bytea;
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(country) is distinct from 1 then return 'unavailable'; end if;
  if request_id is null or from_day is null or cardinality(days) not between 1 and 7 or days is null
    or not(days<@array[1,2,3,4,5,6,7]) or start_time is null or start_time>=time '24:00' or extract(second from start_time)<>0
    or end_day<from_day then return 'invalid'; end if;
  select array_agg(distinct day order by day) into ordered_days from unnest(days) day;
  if cardinality(ordered_days)<>cardinality(days) then return 'invalid'; end if;
  digest:=sha256(convert_to(jsonb_build_array('group-series',target_group,expected_version,from_day,ordered_days,start_time,end_day)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select s.* into g from sportmap.sport_groups s
    join sportmap.group_catalog(country) c on c.venue_id=s.venue_id and c.sport_id=s.sport_id where s.id=target_group for update of s;
  if not found or not sportmap.can_schedule_group(g,actor) then return 'unavailable'; end if;
  select * into old from sportmap.session_write_receipts r where r.actor_id=actor and r.request_id=sportmap_save_group_series.request_id;
  if found then return case when old.fingerprint=digest then 'saved' else 'invalid' end; end if;
  if g.schedule_version is distinct from expected_version then return 'stale'; end if;
  select c.zone into zone_name from sportmap.group_catalog(country) c where c.venue_id=g.venue_id and c.sport_id=g.sport_id;
  if from_day<(now_at at time zone zone_name)::date then return 'invalid'; end if;

  begin
    update sportmap.sport_groups s set schedule_version=s.schedule_version+1 where s.id=g.id returning * into g;
    insert into sportmap.group_schedule_versions(group_id,version,effective_on,weekdays,local_time,ends_on)
      values(g.id,g.schedule_version,from_day,ordered_days,start_time,end_day);
    for occ in
      select o.* from sportmap.sport_group_occurrences o left join sportmap.games live on live.id=o.game_id
      where o.group_id=g.id and o.local_date>=from_day and not o.cancelled and not o.explicit_change
        and coalesce(live.starts_at,o.starts_at)>now_at and coalesce(live.status,'open')='open'
      order by o.local_date,o.id for update of o
    loop
      new_time:=null;
      if extract(isodow from occ.local_date)::int=any(ordered_days) and (end_day is null or occ.local_date<=end_day) then
        new_time:=(occ.local_date+start_time) at time zone zone_name;
        if new_time<=now_at or (new_time at time zone zone_name)<>(occ.local_date+start_time) then new_time:=null; end if;
      end if;
      outcome:=sportmap.adjust_group_occurrence(g,occ,new_time,'series',false);
      if outcome not in ('saved','unchanged') then raise sqlstate 'SM540'; end if;
    end loop;
    perform sportmap.fill_group_calendar(g,zone_name,now_at);
    insert into sportmap.session_write_receipts values(actor,request_id,digest,'rescheduled');
    return 'saved';
  exception when sqlstate 'SM540' then return outcome;
  end;
end
$$;

create function public.sportmap_change_group_occurrence(country text,target_group uuid,target_occurrence uuid,
  expected_version integer,expected_game_revision integer,request_id uuid,new_local_start timestamp,reason text)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.sport_groups%rowtype;
  occ sportmap.sport_group_occurrences%rowtype;
  old sportmap.session_write_receipts%rowtype;
  zone_name text;
  next_start timestamptz;
  current_game_revision integer;
  outcome text;
  digest bytea;
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(country) is distinct from 1 then return 'unavailable'; end if;
  if request_id is null or not sportmap.valid_outdoor_text(to_jsonb(reason),160,3)
    or new_local_start<>date_trunc('minute',new_local_start) then return 'invalid'; end if;
  digest:=sha256(convert_to(jsonb_build_array('group-occurrence',target_group,target_occurrence,expected_version,
    expected_game_revision,new_local_start,reason)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select s.* into g from sportmap.sport_groups s
    join sportmap.group_catalog(country) c on c.venue_id=s.venue_id and c.sport_id=s.sport_id where s.id=target_group for update of s;
  if not found or not sportmap.can_schedule_group(g,actor) then return 'unavailable'; end if;
  select * into old from sportmap.session_write_receipts r where r.actor_id=actor and r.request_id=sportmap_change_group_occurrence.request_id;
  if found then return case when old.fingerprint=digest then old.outcome else 'invalid' end; end if;
  select * into occ from sportmap.sport_group_occurrences x where x.group_id=g.id and x.id=target_occurrence for update;
  if not found then return 'unavailable'; end if;
  if occ.edit_version is distinct from expected_version then return 'stale'; end if;
  select x.schedule_revision into current_game_revision from sportmap.games x where x.id=occ.game_id for update;
  if current_game_revision is distinct from expected_game_revision then return 'stale'; end if;

  select c.zone into zone_name from sportmap.group_catalog(country) c where c.venue_id=g.venue_id and c.sport_id=g.sport_id;
  next_start:=new_local_start at time zone zone_name;
  if (next_start at time zone zone_name) is distinct from new_local_start then return 'invalid'; end if;
  outcome:=sportmap.adjust_group_occurrence(g,occ,next_start,reason,true);
  if outcome='saved' then
    insert into sportmap.session_write_receipts values(actor,request_id,digest,'rescheduled');
    return 'rescheduled';
  end if;
  return outcome;
end
$$;

alter function public.sportmap_manage_sport_group(text,uuid,text,uuid) set schema sportmap;
alter function sportmap.sportmap_manage_sport_group(text,uuid,text,uuid) rename to manage_group_before_calendar;

create function public.sportmap_manage_sport_group(country text,target_group uuid,operation text,item_key uuid)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.sport_groups%rowtype;
  occ sportmap.sport_group_occurrences%rowtype;
  zone_name text;
  outcome text;
begin
  if not public.sportmap_account_access() then return 'unavailable'; end if;
  if sportmap.session_location_capability(country)=1 and operation in ('generate','cancel_occurrence') then
    select s.* into g from sportmap.sport_groups s
      join sportmap.group_catalog(country) c on c.venue_id=s.venue_id and c.sport_id=s.sport_id where s.id=target_group for update of s;
    if not found or not sportmap.can_schedule_group(g,actor) then return 'unavailable'; end if;
    if operation='generate' and g.schedule_version>0 then
      select c.zone into zone_name from sportmap.group_catalog(country) c where c.venue_id=g.venue_id and c.sport_id=g.sport_id;
      perform sportmap.fill_group_calendar(g,zone_name,clock_timestamp());
      return 'saved';
    elsif operation='cancel_occurrence' then
      select * into occ from sportmap.sport_group_occurrences o where o.id=item_key and o.group_id=g.id for update;
      if not found then return 'unavailable'; end if;
      outcome:=sportmap.adjust_group_occurrence(g,occ,null,'cancelled',true);
      return case when outcome='unchanged' then 'saved' else outcome end;
    end if;
  end if;
  return sportmap.manage_group_before_calendar(country,target_group,operation,item_key);
end
$$;

create function sportmap.refresh_group_calendars() returns integer
language plpgsql set search_path='' as $$
declare
  target record;
  g sportmap.sport_groups%rowtype;
  now_at timestamptz:=clock_timestamp();
  changes integer:=0;
begin
  for target in select s.id,c.time_zone as zone
    from sportmap.sport_groups s join sportmap.venues v on v.id=s.venue_id and v.is_public
    join sportmap.cities c on c.id=v.city_id
    join sportmap.countries co on co.code=c.country_code and co.core_features_enabled and co.sport_groups_enabled
    where s.schedule_version>0 and s.calendar_refresh_after<=now_at and sportmap.session_location_capability(co.code)=1
      and not exists(select from sportmap.account_restrictions r where r.user_id=s.owner_id)
    order by s.calendar_refresh_after,s.id limit 50 for update of s skip locked
  loop
    select * into g from sportmap.sport_groups s where s.id=target.id;
    changes:=changes+sportmap.fill_group_calendar(g,target.zone,now_at);
  end loop;
  return changes;
end
$$;

create or replace function public.sportmap_process_due_jobs()
returns integer language plpgsql security definer set search_path='' as $$
begin
  if not pg_try_advisory_xact_lock(hashtextextended('sportmap:due-jobs',0)) then return 0; end if;
  delete from sportmap.pilot_game_journeys where started_at < now() - interval '120 days';
  delete from sportmap.pilot_connection_attempts where invited_at < now() - interval '120 days';
  update sportmap.avatar_uploads set state = 'retired', retired_at = now()
  where media_slot = 5 and state = 'active' and group_review = 'pending' and created_at <= now() - interval '7 days';
  perform sportmap.refresh_group_calendars();
  return sportmap.sportmap_process_due_jobs();
end
$$;

revoke all on function sportmap.can_schedule_group(sportmap.sport_groups,uuid),
  sportmap.upcoming_group_dates(sportmap.sport_groups,text,timestamptz),sportmap.fill_group_calendar(sportmap.sport_groups,text,timestamptz),
  sportmap.adjust_group_occurrence(sportmap.sport_groups,sportmap.sport_group_occurrences,timestamptz,text,boolean),
  sportmap.refresh_group_calendars(),sportmap.manage_group_before_calendar(text,uuid,text,uuid),
  public.sportmap_group_calendar(text,uuid),public.sportmap_save_group_series(text,uuid,integer,uuid,date,integer[],time,date),
  public.sportmap_change_group_occurrence(text,uuid,uuid,integer,integer,uuid,timestamp,text),
  public.sportmap_manage_sport_group(text,uuid,text,uuid) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_group_calendar(text,uuid),public.sportmap_save_group_series(text,uuid,integer,uuid,date,integer[],time,date),
  public.sportmap_change_group_occurrence(text,uuid,uuid,integer,integer,uuid,timestamp,text),
  public.sportmap_manage_sport_group(text,uuid,text,uuid) to authenticated;
notify pgrst,'reload schema';

alter function public.sportmap_set_group_rsvp(text,uuid,boolean) set schema sportmap;
alter function sportmap.sportmap_set_group_rsvp(text,uuid,boolean) rename to set_group_rsvp_before_calendar;

create function public.sportmap_set_group_rsvp(country text,occurrence uuid,attending boolean)
returns text language plpgsql security definer set search_path='' as $$
declare version integer;
begin
  if not public.sportmap_account_access() then return 'unavailable'; end if;
  if sportmap.session_location_capability(country)=1 then
    select o.edit_version into version from sportmap.sport_group_occurrences o
    join sportmap.sport_groups g on g.id=o.group_id
    join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id where o.id=occurrence for update of g;
    if version>0 then return 'stale'; end if;
  end if;
  return sportmap.set_group_rsvp_before_calendar(country,occurrence,attending);
end
$$;

create function public.sportmap_rsvp_group_occurrence(country text,occurrence uuid,expected_occurrence_version integer,
  expected_game_revision integer,attending boolean)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.sport_groups%rowtype;
  evt sportmap.sport_group_occurrences%rowtype;
begin
  if not public.sportmap_account_access() or attending is null or sportmap.session_location_capability(country) is distinct from 1
    then return 'unavailable'; end if;
  select s.* into g from sportmap.sport_group_occurrences o join sportmap.sport_groups s on s.id=o.group_id
  join sportmap.group_catalog(country) c on c.venue_id=s.venue_id and c.sport_id=s.sport_id where o.id=occurrence for update of s;
  if not found or sportmap.group_blocked(actor,g.owner_id) or not exists(
    select from sportmap.sport_group_members m where m.group_id=g.id and m.user_id=actor and m.approved) then return 'unavailable'; end if;
  select * into evt from sportmap.sport_group_occurrences o where o.id=occurrence for update;
  if evt.edit_version is distinct from expected_occurrence_version then return 'stale'; end if;
  if evt.game_id is null then
    if expected_game_revision is not null then return 'stale'; end if;
    return sportmap.set_group_rsvp_before_calendar(country,occurrence,attending);
  end if;
  return public.sportmap_set_group_rsvp_v2(country,occurrence,attending,expected_game_revision);
end
$$;

revoke all on function sportmap.set_group_rsvp_before_calendar(text,uuid,boolean),
  public.sportmap_set_group_rsvp(text,uuid,boolean),public.sportmap_rsvp_group_occurrence(text,uuid,integer,integer,boolean)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_set_group_rsvp(text,uuid,boolean),
  public.sportmap_rsvp_group_occurrence(text,uuid,integer,integer,boolean) to authenticated;
notify pgrst,'reload schema';

create or replace function sportmap.group_occurrences_summary(target_group uuid, viewer uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_agg(jsonb_build_object(
    'id',o.id,'editVersion',o.edit_version,'startsAt',coalesce(g.starts_at,o.starts_at),'cancelled',o.cancelled or coalesce(g.status='cancelled',false),
    'count',case when g.id is not null then u.held_allocations+c.host_plays::int
      else (select count(*) from sportmap.sport_group_rsvps r where r.occurrence_id=o.id) end,
    'capacity',c.participant_limit,'revision',g.schedule_revision,'gameId',g.id,
    'needsReconfirmation',p.status='needs_reconfirmation',
    'mine',case when g.id is not null then
      case when g.host_user_id=viewer then c.host_plays else coalesce(p.status='confirmed',false) end
      else exists(select from sportmap.sport_group_rsvps r where r.occurrence_id=o.id and r.user_id=viewer) end
  ) order by coalesce(g.starts_at,o.starts_at),o.id)
  from sportmap.sport_group_occurrences o left join sportmap.games g on g.id=o.game_id
  left join sportmap.session_capacity c on c.game_id=g.id
  left join lateral sportmap.session_slot_usage(g.id) u on g.id is not null
  left join sportmap.participations p on p.game_id=g.id and p.player_id=viewer
  where o.group_id=target_group and coalesce(g.starts_at,o.starts_at)>now()
$$;
