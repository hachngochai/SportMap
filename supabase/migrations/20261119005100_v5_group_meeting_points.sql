-- Recurring outdoor groups have their own point. Publishing an occurrence
-- snapshots that point into the existing game-scoped location contract.
alter table sportmap.venues add column session_group_id uuid references sportmap.sport_groups(id)
  on delete cascade deferrable initially deferred;
alter table sportmap.venues drop constraint venue_session_scope;
alter table sportmap.venues add constraint venue_session_scope check (
  (session_kind is null and session_game_id is null and session_group_id is null)
  or (session_kind is not null and session_kind in ('meeting','facility') and session_game_id is not null and session_group_id is null)
  or (session_kind is not null and session_kind='meeting' and session_game_id is null and session_group_id is not null)
);
create unique index venue_group_scope on sportmap.venues(session_group_id) where session_group_id is not null;

alter table sportmap.sport_groups add column location_kind text not null default 'catalog',
  add column creation_fingerprint bytea;
alter table sportmap.sport_groups add constraint sport_group_location_kind check (
  location_kind='catalog' or (location_kind='meeting' and kind='regular' and sport_id in ('running','cycling'))
);
alter table sportmap.sport_groups add column catalog_venue_id text generated always as (
  case when location_kind='catalog' then venue_id end
) stored;
alter table sportmap.sport_groups add constraint sport_group_catalog_choice foreign key(catalog_venue_id,sport_id)
  references sportmap.venue_sports(venue_id,sport_id);
alter table sportmap.sport_groups add constraint sport_group_venue_fk foreign key(venue_id)
  references sportmap.venues(id) deferrable initially deferred;
alter table sportmap.sport_groups add constraint sport_group_sport_fk foreign key(sport_id) references sportmap.sports(id);
alter table sportmap.sport_groups drop constraint sport_groups_venue_id_sport_id_fkey;

create function sportmap.check_group_location_scope() returns trigger
language plpgsql set search_path='' as $$
begin
  if not exists(select from sportmap.venues v where v.id=new.venue_id and (
    (new.location_kind='catalog' and v.session_kind is null)
    or (new.location_kind='meeting' and v.session_group_id=new.id))) then
    raise check_violation using message='group_location_scope';
  end if;
  return new;
end
$$;
create trigger sport_group_location_scope before insert or update of venue_id,location_kind on sportmap.sport_groups
for each row execute function sportmap.check_group_location_scope();

create or replace function sportmap.check_session_place_scope() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'games' then
    if exists (select from sportmap.venues v where v.id = new.venue_id
      and (v.session_group_id is not null or (v.session_game_id is not null and v.session_game_id <> new.id)))
    then raise check_violation using message = 'session_location_scope'; end if;
  elsif exists (select from sportmap.venues v where v.id = new.venue_id and v.session_kind is not null) then
    raise check_violation using message = 'session_location_is_not_catalog';
  end if;
  return new;
end
$$;

create or replace function sportmap.group_catalog(country text)
returns table (venue_id text, city_id text, sport_id text, zone text)
language sql stable set search_path = '' as $$
  select v.id, c.id, vs.sport_id, c.time_zone
  from sportmap.venues v join sportmap.cities c on c.id = v.city_id
  join sportmap.countries co on co.code = c.country_code
  join sportmap.venue_sports vs on vs.venue_id = v.id
  where v.is_public and v.session_kind is null and co.core_features_enabled and co.sport_groups_enabled and co.code = country
  union all
  select v.id,c.id,g.sport_id,c.time_zone
  from sportmap.venues v join sportmap.cities c on c.id=v.city_id
  join sportmap.countries co on co.code=c.country_code
  join sportmap.sport_groups g on g.id=v.session_group_id and g.venue_id=v.id
  where v.is_public and co.core_features_enabled and co.sport_groups_enabled and co.session_locations_enabled and co.code=country
$$;

create function sportmap.public_place_fields(location jsonb,target_country text)
returns table(city_id text,name text,address text,point extensions.geometry)
language plpgsql stable set search_path='' as $$
declare
  place_kind text:=location->>'kind';
  place_name text:=btrim(location->>'name');
  place_address text:=btrim(location->>'address');
  place_city sportmap.cities%rowtype;
  pin extensions.geometry;
  longitude numeric;
  latitude numeric;
begin
  if jsonb_typeof(location) is distinct from 'object' or octet_length(location::text)>2048 then return; end if;
  if place_kind is null
    or place_kind not in ('meeting','facility')
    or location - array['kind','cityId','name','address','point','publicAcknowledged'] <> '{}'
    or location->'publicAcknowledged' is distinct from 'true'::jsonb
    or jsonb_typeof(location->'name') is distinct from 'string'
    or jsonb_typeof(location->'address') is distinct from 'string'
    or jsonb_typeof(location->'cityId') is distinct from 'string'
    or char_length(place_name) not between 3 and 160 or char_length(place_address) not between 5 and 250
    or place_name ~ '[[:cntrl:]]' or place_address ~ '[[:cntrl:]]'
    or not sportmap.valid_game_description(place_name) or not sportmap.valid_game_description(place_address)
    or jsonb_typeof(location->'point') is distinct from 'object'
    or (location->'point') - array['lng','lat'] <> '{}'
    or jsonb_typeof(location#>'{point,lng}') is distinct from 'number'
    or jsonb_typeof(location#>'{point,lat}') is distinct from 'number'
  then return; end if;

  longitude := (location#>>'{point,lng}')::numeric;
  latitude := (location#>>'{point,lat}')::numeric;
  if longitude not between -180 and 180 or latitude not between -90 and 90 then return; end if;
  pin := extensions.st_setsrid(extensions.st_makepoint(longitude::float8, latitude::float8), 4326);

  select c.* into place_city from sportmap.cities c
  join sportmap.countries co on co.code = c.country_code
  where c.id = location->>'cityId' and c.country_code = target_country
    and co.session_locations_enabled and extensions.st_covers(co.bounds, pin) and extensions.st_covers(c.bounds, pin)
    and (c.search_region_id is null or exists (
      select from sportmap.search_regions r where r.id = c.search_region_id and extensions.st_covers(r.geometry, pin)
    ));
  if not found then return; end if;
  return query select place_city.id,place_name,place_address,pin;
end
$$;

create or replace function sportmap.resolve_session_place(location jsonb, game_id text, sport_id text, country_code text)
returns text language plpgsql set search_path = '' as $$
declare
  place_kind text := location->>'kind';
  place record;
  place_id text;
begin
  if jsonb_typeof(location) is distinct from 'object' or octet_length(location::text) > 2048 then return null; end if;

  if place_kind = 'catalog' then
    if location - array['kind','venueId'] <> '{}' or jsonb_typeof(location->'venueId') is distinct from 'string' then return null; end if;
    return (
      select v.id from sportmap.venues v join sportmap.cities c on c.id = v.city_id
      where v.id = location->>'venueId' and v.session_kind is null and c.country_code = resolve_session_place.country_code
        and sportmap.game_place_supports(v.id, resolve_session_place.sport_id, game_id)
    );
  end if;

  if not coalesce((place_kind='meeting' and sport_id in ('running','cycling'))
    or (place_kind='facility' and sport_id not in ('running','cycling')),false) then return null; end if;
  select * into place from sportmap.public_place_fields(location,country_code);
  if not found then return null; end if;

  select v.id into place_id from sportmap.venues v
    where v.session_game_id = game_id and v.session_kind = place_kind and v.is_public
      and v.city_id = place.city_id and v.name = place.name and v.area = place.address and extensions.st_equals(v.point,place.point);
  if found then return place_id; end if;

  place_id := 'session-place-' || gen_random_uuid()::text;
  insert into sportmap.venues (id, city_id, name, area, point, is_public, session_kind, session_game_id)
  values (place_id, place.city_id, place.name, place.address,place.point, true, place_kind, game_id);

  if place_kind = 'facility' then
    insert into sportmap.venue_proposals (id, submitted_by, kind, name, address, note, origin, session_venue_id)
    values (gen_random_uuid(), auth.uid(), 'new', place.name, place.address,
      'Khai khi tạo hoặc đổi địa điểm buổi chơi.', 'session', place_id);
  end if;
  return place_id;
end
$$;

create or replace function public.sportmap_create_sport_group(
  country text, request_id uuid, group_kind text, group_name text, venue text, sport text,
  day_of_week integer, start_time time, seats integer, from_intent uuid
) returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  existing sportmap.sport_groups%rowtype;
  city text;
begin
  if actor is null then return 'unavailable'; end if;
  select c.city_id into city from sportmap.group_catalog(country) c where c.venue_id = venue and c.sport_id = sport
    and exists(select from sportmap.venues v where v.id=venue and v.session_kind is null);
  if not found or request_id is null or group_kind is null or group_kind not in ('regular','club','team')
    or group_name is null or char_length(btrim(group_name)) not between 2 and 48
    or group_name ~ '[[:cntrl:]]' or not sportmap.valid_game_description(btrim(group_name))
    or day_of_week is null or day_of_week not between 1 and 7
    or start_time is null or start_time >= time '24:00' or seats is null or seats not between 2 and 50
    then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:group-owner:' || actor::text,0));
  select * into existing from sportmap.sport_groups where id = request_id;
  if found then return case when existing.owner_id = actor and existing.kind = group_kind
    and existing.name = btrim(group_name) and existing.venue_id = venue and existing.sport_id = sport
    and existing.weekday = day_of_week and existing.local_time = start_time and existing.capacity = seats
    and existing.source_intent is not distinct from from_intent then 'saved' else 'unavailable' end; end if;
  if from_intent is not null and not exists (select from sportmap.play_intents i
    where i.id = from_intent and i.host_id = actor and i.city_id = city and i.sport_id = sport
      and i.status = 'open' and i.expires_at > now()
      and ((i.purpose = 'regular' and group_kind in ('regular','club')) or (i.purpose = 'opponent' and group_kind = 'team'))
  ) then return 'unavailable'; end if;
  if (select count(*) from sportmap.sport_groups where owner_id = actor) >= 10 then return 'limited'; end if;
  insert into sportmap.sport_groups (id, owner_id, kind, name, venue_id, sport_id, weekday, local_time, capacity, source_intent, team_code)
  values (request_id, actor, group_kind, btrim(group_name), venue, sport, day_of_week, start_time, seats,
    from_intent, case when group_kind = 'team' then gen_random_uuid() end)
  on conflict do nothing;
  if not found then return 'unavailable'; end if;
  insert into sportmap.sport_group_members (group_id, user_id, alias, approved)
  values (request_id, actor, 'Chủ nhóm', true);
  return 'saved';
end $$;

create function public.sportmap_create_meeting_group(country text,request_id uuid,group_name text,location jsonb,sport text,
  day_of_week integer,start_time time,seats integer,from_intent uuid)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  existing sportmap.sport_groups%rowtype;
  place record;
  location_id text:='group-place-'||request_id;
  fingerprint bytea;
begin
  if not public.sportmap_account_access() or not exists(select from sportmap.countries c where c.code=country
    and c.core_features_enabled and c.sport_groups_enabled and c.session_locations_enabled) then return 'unavailable'; end if;
  if request_id is null or sport is null or sport not in ('running','cycling') or location->>'kind' is distinct from 'meeting'
    or group_name is null or char_length(btrim(group_name)) not between 2 and 48
    or group_name ~ '[[:cntrl:]]' or not sportmap.valid_game_description(btrim(group_name))
    or day_of_week is null or day_of_week not between 1 and 7 or start_time is null or start_time>=time '24:00'
    or seats is null or seats not between 2 and 50 then return 'invalid'; end if;
  fingerprint:=sha256(convert_to(jsonb_build_array(country,request_id,btrim(group_name),location,sport,day_of_week,start_time,seats,from_intent)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('sportmap:meeting-group:'||request_id,0));
  perform pg_advisory_xact_lock(hashtextextended('sportmap:group-owner:'||actor,0));
  select * into existing from sportmap.sport_groups g where g.id=request_id;
  if found then return case when existing.owner_id=actor and existing.creation_fingerprint=fingerprint then 'saved' else 'unavailable' end; end if;
  select * into place from sportmap.public_place_fields(location,country);
  if not found then return 'invalid'; end if;
  if from_intent is not null and not exists(select from sportmap.play_intents i where i.id=from_intent and i.host_id=actor
    and i.city_id=place.city_id and i.sport_id=sport and i.status='open' and i.expires_at>now() and i.purpose='regular')
    then return 'unavailable'; end if;
  if (select count(*) from sportmap.sport_groups g where g.owner_id=actor)>=10 then return 'limited'; end if;

  insert into sportmap.venues(id,city_id,name,area,point,is_public,session_kind,session_group_id)
  values(location_id,place.city_id,place.name,place.address,place.point,true,'meeting',request_id);
  insert into sportmap.sport_groups(id,owner_id,kind,name,venue_id,sport_id,weekday,local_time,capacity,source_intent,location_kind,creation_fingerprint)
  values(request_id,actor,'regular',btrim(group_name),location_id,sport,day_of_week,start_time,seats,from_intent,'meeting',fingerprint);
  insert into sportmap.sport_group_members(group_id,user_id,alias,approved) values(request_id,actor,'Chủ nhóm',true);
  return 'saved';
end
$$;
revoke all on function sportmap.check_group_location_scope(),sportmap.public_place_fields(jsonb,text),
  public.sportmap_create_meeting_group(text,uuid,text,jsonb,text,integer,time,integer,uuid)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_create_meeting_group(text,uuid,text,jsonb,text,integer,time,integer,uuid) to authenticated;

create function sportmap.group_session_location(venue text) returns jsonb
language sql stable set search_path='' as $$
  select case when v.session_group_id is not null then jsonb_build_object(
    'kind','meeting','cityId',v.city_id,'name',v.name,'address',v.area,
    'point',jsonb_build_object('lng',extensions.st_x(v.point),'lat',extensions.st_y(v.point)),'publicAcknowledged',true)
  else jsonb_build_object('kind','catalog','venueId',v.id) end
  from sportmap.venues v where v.id=venue and v.is_public
$$;
revoke all on function sportmap.group_session_location(text) from public,anon,authenticated,sportmap_discovery_reader;

create or replace function public.sportmap_group_publication(target_country text,occurrence uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',o.id,'groupId',g.id,'name',g.name,'sport',g.sport_id,'venue',g.venue_id,
    'location',sportmap.group_session_location(g.venue_id),
    'venueName',v.name,'timeZone',c.zone,'startsAt',to_char(o.starts_at at time zone c.zone,'YYYY-MM-DD"T"HH24:MI'),
    'version',o.edit_version,'gameId',o.game_id,'capacity',g.capacity,'reserved',
    (select count(*) from sportmap.sport_group_rsvps r where r.occurrence_id=o.id and r.user_id<>g.owner_id
      and not sportmap.group_blocked(g.owner_id,r.user_id)
      and not exists(select from sportmap.account_restrictions a where a.user_id=r.user_id)),
    'hostPlays',exists(select from sportmap.sport_group_rsvps r where r.occurrence_id=o.id and r.user_id=g.owner_id),
    'pricing',case when p.version is not null then jsonb_build_object('version',p.version,'fee',p.dropin_fee,'duration',p.duration) end)
  from sportmap.sport_group_occurrences o join sportmap.sport_groups g on g.id=o.group_id
  join sportmap.group_catalog(target_country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
  join sportmap.venues v on v.id=g.venue_id
  join sportmap.countries country on country.code=target_country and country.game_creation_enabled
  left join sportmap.tennis_group_terms p on p.group_id=g.id
  where o.id=occurrence and g.owner_id=auth.uid() and public.sportmap_account_access()
    and sportmap.session_location_capability(target_country)=1
    and (o.game_id is not null or (not o.cancelled and o.starts_at>now() and o.starts_at<=now()+interval '30 days'))
$$;

create or replace function public.sportmap_publish_group_session(request_id uuid,target_country text,occurrence uuid,
  occurrence_version integer,pricing_version integer, allow_entry_reset boolean,
  target_sport_id text,location jsonb,local_start timestamp,slots integer,game_level text,game_choices jsonb,
  game_description text,game_brief jsonb,source_intent uuid,game_domain jsonb,goalkeepers integer,outfield_players integer,
  capacity jsonb,offline_guests jsonb,preset text,preset_version integer,game_name text)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.sport_groups%rowtype;
  o sportmap.sport_group_occurrences%rowtype;
  pricing sportmap.tennis_group_terms%rowtype;
  zone_name text;
  game_key text:='game-'||request_id;
  prior_members uuid[];
  hold_seats boolean;
  outcome text;
  fingerprint bytea;
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(target_country) is distinct from 1
    then return 'forbidden'; end if;
  if request_id is null or occurrence_version is null or allow_entry_reset is null or source_intent is not null
    or not sportmap.valid_session_capacity(capacity) or not sportmap.valid_session_brief(target_sport_id,game_brief)
    then return 'invalid'; end if;
  fingerprint:=sha256(convert_to(jsonb_build_array(request_id,target_country,occurrence,occurrence_version,pricing_version,allow_entry_reset,
    target_sport_id,location,local_start,slots,game_level,game_choices,game_description,game_brief,game_domain,
    goalkeepers,outfield_players,capacity,offline_guests,preset,preset_version,game_name)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select s.* into g from sportmap.sport_group_occurrences x join sportmap.sport_groups s on s.id=x.group_id
    join sportmap.group_catalog(target_country) c on c.venue_id=s.venue_id and c.sport_id=s.sport_id
    join sportmap.countries co on co.code=target_country and co.game_creation_enabled
    where x.id=occurrence and s.owner_id=actor for update of s;
  if not found then return 'forbidden'; end if;
  select * into o from sportmap.sport_group_occurrences x where x.id=occurrence for update;
  if o.game_id is not null then return case when o.game_id=game_key and o.publication_fingerprint=fingerprint
    then 'created' else 'stale_group_occurrence' end; end if;
  if o.edit_version is distinct from occurrence_version or o.cancelled or o.starts_at<=clock_timestamp()
    then return 'stale_group_occurrence'; end if;
  if exists(select from sportmap.games x where x.id=game_key) then return 'invalid'; end if;
  select c.zone into zone_name from sportmap.group_catalog(target_country) c where c.venue_id=g.venue_id and c.sport_id=g.sport_id;
  if g.sport_id is distinct from target_sport_id or location is distinct from sportmap.group_session_location(g.venue_id)
    or date_trunc('minute',o.starts_at at time zone zone_name) is distinct from local_start then return 'stale_group_occurrence'; end if;

  select * into pricing from sportmap.tennis_group_terms p where p.group_id=g.id;
  if pricing.version is distinct from pricing_version then return 'stale_group_occurrence'; end if;
  if pricing.version is not null then
    game_brief:=(game_brief-'cost'-'amount'-'unit'-'minimum'-'maximum')
      ||jsonb_build_object('duration',pricing.duration)
      ||case when pricing.dropin_fee is null then '{"cost":"unknown"}'::jsonb
        when pricing.dropin_fee=0 then '{"cost":"free"}'::jsonb
        else jsonb_build_object('cost','estimate','amount',pricing.dropin_fee,'unit','person') end;
  end if;
  select coalesce(array_agg(r.user_id),'{}'::uuid[]) into prior_members
    from sportmap.sport_group_rsvps r join sportmap.sport_group_members m on m.group_id=r.group_id and m.user_id=r.user_id
    where r.occurrence_id=o.id and r.user_id<>actor and m.approved and not sportmap.group_blocked(actor,r.user_id)
      and not exists(select from sportmap.account_restrictions a where a.user_id=r.user_id);
  -- A private RSVP cannot supply public pairing consent, a quota position or a scoped rating.
  hold_seats:=goalkeepers is null and coalesce(game_brief#>>'{pickleball,mode}','')<>'fixed'
    and not coalesce((game_brief#>'{pickleball,acceptsNr}')='false'::jsonb,false)
    and not coalesce(target_sport_id='pickleball' and game_domain->>'requirement'='range',false)
    and slots>cardinality(prior_members);
  if cardinality(prior_members)>0 and not hold_seats and not allow_entry_reset then return 'group_entries_need_review'; end if;

  begin
    outcome:=public.sportmap_create_preset_session(request_id,target_country,target_sport_id,location,local_start,slots,game_level,
      game_choices,game_description,game_brief,null,game_domain,goalkeepers,outfield_players,capacity,offline_guests,preset,preset_version,game_name);
    if outcome is distinct from 'created' then raise sqlstate 'SM541'; end if;
    if hold_seats and cardinality(prior_members)>0 then
      insert into sportmap.participations(game_id,player_id,status,offer_expires_at,group_occurrence_id)
        select game_key,member,'needs_reconfirmation',least(o.starts_at,clock_timestamp()+interval '24 hours'),o.id
        from unnest(prior_members) member;
      update sportmap.games x set open_slots=x.open_slots-cardinality(prior_members) where x.id=game_key;
    end if;
    update sportmap.sport_group_occurrences x set game_id=game_key,edit_version=o.edit_version+1,
      publication_fingerprint=fingerprint where x.id=o.id;
    delete from sportmap.sport_group_rsvps r where r.occurrence_id=o.id;
    insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
      select member,'group_occurrence_published','/games/'||game_key||'/join'||case when hold_seats then '?group=reconfirm' else '' end,
        'group-occurrence-published:'||o.id||':'||member from unnest(prior_members) member on conflict do nothing;
    return 'created';
  exception when sqlstate 'SM541' then return coalesce(outcome,'invalid'); end;
end
$$;

-- Administrative venue lists and totals use the same catalog scope as discovery.
create or replace function public.sportmap_admin_panel(section text default 'overview',query_text text default '',page_number integer default 1)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare rows jsonb; term text:=left(coalesce(query_text,''),100); skip integer:=(greatest(1,least(coalesce(page_number,1),1000))-1)*25;
begin
 if not public.sportmap_is_admin() then raise insufficient_privilege using message='Admin access required'; end if;
 if section='overview' then return jsonb_build_object('users',(select count(*) from auth.users),'games',(select count(*) from sportmap.games),'reports',(select count(*) from sportmap.safety_reports where status='pending'),'restricted',(select count(*) from sportmap.account_restrictions));
 elsif section='users' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select u.id,u.email,u.email_confirmed_at is not null as verified,exists(select from sportmap.administrators a where a.user_id=u.id) as admin,
 exists(select from sportmap.account_restrictions r where r.user_id=u.id) as restricted,
 coalesce((select jsonb_agg(m.country_code order by m.country_code) from sportmap.moderators m where m.user_id=u.id),'[]') as countries
 from auth.users u where term='' or position(lower(term) in lower(coalesce(u.email,'')||u.id::text))>0 order by u.id limit 25 offset skip) x;
 elsif section='games' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select g.id,g.title_vi as title,g.status,g.schedule_revision as revision,g.starts_at,v.name as venue
 from sportmap.games g join sportmap.venues v on v.id=g.venue_id
 where term='' or position(lower(term) in lower(g.title_vi||g.id||v.name))>0 order by g.starts_at desc,g.id limit 25 offset skip) x;
 elsif section='venues' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select v.id,v.name,v.is_public from sportmap.venues v
 where v.session_kind is null and (v.is_public or exists(select from sportmap.admin_audit a where a.operation='hide_venue' and a.target=v.id))
 and (term='' or position(lower(term) in lower(v.name||v.id))>0) order by v.id limit 25 offset skip) x;
 elsif section='audit' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select a.id,a.actor,a.operation,a.target,a.reason,a.created_at from sportmap.admin_audit a
 where term='' or position(lower(term) in lower(a.operation||a.target||a.reason))>0 order by a.id desc limit 25 offset skip) x;
 else return null; end if;
 return jsonb_build_object('rows',rows,'page',greatest(1,least(coalesce(page_number,1),1000)), 'countries',(select jsonb_agg(code order by code) from sportmap.countries where core_features_enabled));
end $$;

create or replace function public.sportmap_admin_list_v2(section text default 'overview',query_text text default '',page_number integer default 1,filter_value text default 'all')
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare rows jsonb; term text:=left(coalesce(query_text,''),100); skip integer:=(greatest(1,least(coalesce(page_number,1),1000))-1)*25;
begin
 if not public.sportmap_is_admin() then raise insufficient_privilege using message='Admin access required'; end if;
 if filter_value not in ('all','restricted','active','verified','unverified','admin','moderator','open','closed','cancelled','future','public','hidden') then raise invalid_parameter_value; end if;
 if section='overview' then return jsonb_build_object('users',(select count(*) from auth.users),'games',(select count(*) from sportmap.games),'reports',(select count(*) from sportmap.safety_reports where status='pending'),'restricted',(select count(*) from sportmap.account_restrictions));
 elsif section='users' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select u.id,u.email,u.email_confirmed_at is not null as verified,exists(select from sportmap.administrators a where a.user_id=u.id) as admin,
 exists(select from sportmap.account_restrictions r where r.user_id=u.id) as restricted,
 coalesce((select jsonb_agg(m.country_code order by m.country_code) from sportmap.moderators m where m.user_id=u.id),'[]') as countries
 from auth.users u where (term='' or position(lower(term) in lower(coalesce(u.email,'')||u.id::text))>0) and (filter_value='all' or (filter_value='restricted' and exists(select from sportmap.account_restrictions r where r.user_id=u.id)) or (filter_value='active' and not exists(select from sportmap.account_restrictions r where r.user_id=u.id)) or (filter_value='verified' and u.email_confirmed_at is not null) or (filter_value='unverified' and u.email_confirmed_at is null) or (filter_value='admin' and exists(select from sportmap.administrators a where a.user_id=u.id)) or (filter_value='moderator' and exists(select from sportmap.moderators m where m.user_id=u.id))) order by u.id limit 26 offset skip) x;
 elsif section='games' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select g.id,g.title_vi as title,g.status,g.schedule_revision as revision,g.starts_at,v.name as venue
 from sportmap.games g join sportmap.venues v on v.id=g.venue_id
 where (term='' or position(lower(term) in lower(g.title_vi||g.id||v.name))>0) and (filter_value='all' or g.status=filter_value or (filter_value='future' and g.starts_at>now() and g.status in ('open','closed'))) order by g.starts_at desc,g.id limit 26 offset skip) x;
 elsif section='venues' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select v.id,v.name,v.is_public from sportmap.venues v
 where v.session_kind is null and (v.is_public or exists(select from sportmap.admin_audit a where a.operation='hide_venue' and a.target=v.id))
 and (term='' or position(lower(term) in lower(v.name||v.id))>0) and (filter_value='all' or (filter_value='public' and v.is_public) or (filter_value='hidden' and not v.is_public)) order by v.id limit 26 offset skip) x;
 elsif section='audit' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select a.id,a.actor,a.operation,a.target,a.reason,a.created_at from sportmap.admin_audit a
 where term='' or position(lower(term) in lower(a.operation||a.target||a.reason))>0 order by a.id desc limit 26 offset skip) x;
 else return null; end if;
 return jsonb_build_object('rows',coalesce((select jsonb_agg(value order by ord) from jsonb_array_elements(rows) with ordinality x(value,ord) where ord<=25),'[]'),'has_more',jsonb_array_length(rows)>25,'page',greatest(1,least(coalesce(page_number,1),1000)), 'countries',(select jsonb_agg(code order by code) from sportmap.countries where core_features_enabled));
end $$;

create or replace function public.sportmap_admin_records_v2(section text default 'users',query_text text default '',page_number integer default 1,filter_value text default 'all',sort_order text default 'default')
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare rows jsonb; term text:=left(coalesce(query_text,''),100); skip integer:=(greatest(1,least(coalesce(page_number,1),1000))-1)*25;
begin
 if not public.sportmap_is_admin() then raise insufficient_privilege using message='Admin access required'; end if;
 if filter_value not in ('all','restricted','active','verified','unverified','admin','moderator','open','closed','cancelled','future','upcoming_open','public','hidden') then raise invalid_parameter_value; end if;
 if sort_order not in ('default','oldest','name') then raise invalid_parameter_value; end if;
 if section='overview' then return jsonb_build_object('users',(select count(*) from auth.users),'games',(select count(*) from sportmap.games),'reports',(select count(*) from sportmap.safety_reports where status='pending'),'restricted',(select count(*) from sportmap.account_restrictions));
 elsif section='users' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select u.id,u.email,u.email_confirmed_at is not null as verified,exists(select from sportmap.administrators a where a.user_id=u.id) as admin,
 exists(select from sportmap.account_restrictions r where r.user_id=u.id) as restricted,
 coalesce((select jsonb_agg(m.country_code order by m.country_code) from sportmap.moderators m where m.user_id=u.id),'[]') as countries
 from auth.users u where (term='' or position(lower(term) in lower(coalesce(u.email,'')||u.id::text))>0) and (filter_value='all' or (filter_value='restricted' and exists(select from sportmap.account_restrictions r where r.user_id=u.id)) or (filter_value='active' and not exists(select from sportmap.account_restrictions r where r.user_id=u.id)) or (filter_value='verified' and u.email_confirmed_at is not null) or (filter_value='unverified' and u.email_confirmed_at is null) or (filter_value='admin' and exists(select from sportmap.administrators a where a.user_id=u.id)) or (filter_value='moderator' and exists(select from sportmap.moderators m where m.user_id=u.id))) order by case when sort_order='name' then lower(u.email) end asc nulls last,u.id limit 26 offset skip) x;
 elsif section='games' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select g.id,g.title_vi as title,g.status,g.schedule_revision as revision,g.starts_at,v.name as venue
 from sportmap.games g join sportmap.venues v on v.id=g.venue_id
 where (term='' or position(lower(term) in lower(g.title_vi||g.id||v.name))>0) and (filter_value='all' or g.status=filter_value or (filter_value='future' and g.starts_at>now() and g.status in ('open','closed')) or (filter_value='upcoming_open' and g.starts_at>now() and g.status='open')) order by case when sort_order='name' then lower(g.title_vi) end asc,case when sort_order='oldest' then g.starts_at end asc,g.starts_at desc,g.id limit 26 offset skip) x;
 elsif section='venues' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select v.id,v.name,v.is_public from sportmap.venues v
 where v.session_kind is null and (v.is_public or exists(select from sportmap.admin_audit a where a.operation='hide_venue' and a.target=v.id))
 and (term='' or position(lower(term) in lower(v.name||v.id))>0) and (filter_value='all' or (filter_value='public' and v.is_public) or (filter_value='hidden' and not v.is_public)) order by case when sort_order='name' then lower(v.name) end asc,v.id limit 26 offset skip) x;
 elsif section='audit' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select a.id,a.actor,a.operation,a.target,a.reason,a.created_at from sportmap.admin_audit a
 where term='' or position(lower(term) in lower(a.operation||a.target||a.reason))>0 order by case when sort_order='oldest' then a.id end asc,a.id desc limit 26 offset skip) x;
 else return null; end if;
 return jsonb_build_object('rows',coalesce((select jsonb_agg(value order by ord) from jsonb_array_elements(rows) with ordinality x(value,ord) where ord<=25),'[]'),'has_more',jsonb_array_length(rows)>25,'page',greatest(1,least(coalesce(page_number,1),1000)), 'countries',(select jsonb_agg(code order by code) from sportmap.countries where core_features_enabled));
end $$;

create or replace function public.sportmap_admin_overview_v2(days integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare horizon integer:=case when days in (7,30,90) then days else 30 end; result jsonb;
begin
 if not public.sportmap_is_admin() then raise insufficient_privilege using message='Admin access required'; end if;
 result:=public.sportmap_admin_panel('overview','',1);
 return result||jsonb_build_object(
 'can_moderate',public.sportmap_is_moderator(),
 'venues',(select count(*) from sportmap.venues where is_public and session_kind is null),
 'active_games',(select count(*) from sportmap.games where status='open' and starts_at>now()),
 'days',horizon,
 'schedule',(select coalesce(jsonb_agg(x order by x.day),'[]') from (
 select (g.starts_at at time zone 'Asia/Ho_Chi_Minh')::date as day,count(*) as count
 from sportmap.games g where g.status in ('open','closed') and g.starts_at>=now() and g.starts_at<now()+make_interval(days=>horizon)
 group by 1) x),
 'recent',(select coalesce(jsonb_agg(x),'[]') from (select id,operation,target,actor,reason,created_at from sportmap.admin_audit order by id desc limit 5) x));
end $$;

notify pgrst,'reload schema';
