-- Preserve the scope and provenance of each declaration. NULL means the
-- player explicitly chose NR. A missing row means they have not answered.
create table sportmap.pickleball_ratings (
  user_id uuid not null references auth.users on delete cascade,
  rating_type text not null check (rating_type in ('singles','gender-doubles','mixed-doubles')),
  value_milli integer check (value_milli between 2000 and 8000),
  source text not null default 'player-declared' check (source='player-declared'),
  schema_version integer not null default 1 check (schema_version=1),
  version integer not null check (version>0),
  updated_at timestamptz not null default clock_timestamp(),
  primary key(user_id,rating_type)
);
create table sportmap.pickleball_pair_reviews (
  pair_id uuid primary key references sportmap.game_pair_requests on delete cascade,
  reviewed_by uuid references auth.users on delete set null,
  rating_type text not null check (rating_type in ('gender-doubles','mixed-doubles')),
  decision text not null check(decision in ('eligible','missing-accepted')),
  reviewed_at timestamptz not null default clock_timestamp(),
  approved_at timestamptz
);
alter table sportmap.pickleball_ratings enable row level security;
alter table sportmap.pickleball_pair_reviews enable row level security;
revoke all on sportmap.pickleball_ratings,sportmap.pickleball_pair_reviews from public,anon,authenticated,sportmap_discovery_reader;

create function public.sportmap_my_pickleball_ratings()
returns table(rating_type text,value_milli integer,source text,schema_version integer,version integer,updated_at timestamptz)
language sql stable security definer set search_path='' as $$
  select r.rating_type,r.value_milli,r.source,r.schema_version,r.version,r.updated_at
  from sportmap.pickleball_ratings r
  where r.user_id=auth.uid() and public.sportmap_account_access()
    and sportmap.session_location_capability('VN')=1
  order by r.rating_type
$$;

create function public.sportmap_save_pickleball_rating(
  target_type text,rating_value integer,expected_version integer,request_id uuid
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  previous sportmap.session_write_receipts%rowtype;
  current_version integer;
  fingerprint bytea;
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability('VN') is distinct from 1 then return 'forbidden'; end if;
  if target_type is null or target_type not in ('singles','gender-doubles','mixed-doubles')
    or rating_value not between 2000 and 8000 or expected_version is null or expected_version not between 0 and 2147483646
    or request_id is null
  then return 'invalid'; end if;
  fingerprint:=sha256(convert_to(jsonb_build_array('pickleball-rating',target_type,rating_value,expected_version)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select * into previous from sportmap.session_write_receipts r
    where r.actor_id=actor and r.request_id=sportmap_save_pickleball_rating.request_id;
  if found then return case when previous.fingerprint=fingerprint then 'saved' else 'invalid' end; end if;

  -- Serialize even the first declaration for a type, when there is no row to lock.
  perform pg_advisory_xact_lock(hashtextextended('sportmap:pickleball-rating:'||actor||':'||target_type,0));
  select r.version into current_version from sportmap.pickleball_ratings r where r.user_id=actor and r.rating_type=target_type;
  if coalesce(current_version,0)<>expected_version then return 'stale'; end if;
  insert into sportmap.pickleball_ratings(user_id,rating_type,value_milli,version)
    values(actor,target_type,rating_value,expected_version+1)
    on conflict(user_id,rating_type) do update set value_milli=excluded.value_milli,
      version=excluded.version,updated_at=excluded.updated_at;
  insert into sportmap.session_write_receipts values(actor,request_id,fingerprint,'corrected');
  return 'saved';
end
$$;

create function sportmap.pickleball_pair_decision(g sportmap.games,r sportmap.game_pair_requests)
returns text language plpgsql stable set search_path='' as $$
declare
  plan jsonb:=g.brief->'pickleball';
  rule jsonb:=nullif(plan->'teamRule','null'::jsonb);
  player_count integer;
  outside_range integer;
  total integer;
begin
  if plan is null or (rule is null and (plan->>'acceptsNr')::boolean) then return 'eligible'; end if;
  select count(value_milli),count(*) filter(where value_milli not between (rule->>'minimum')::integer and (rule->>'maximum')::integer),sum(value_milli)
    into player_count,outside_range,total
    from sportmap.pickleball_ratings p
    where p.user_id in (r.inviter_id,r.partner_id) and p.rating_type=plan->>'ratingType';
  if outside_range>0 then return 'rating_out_of_range'; end if;
  if player_count<2 and not (plan->>'acceptsNr')::boolean then return 'rating_required'; end if;
  if rule is null then return 'eligible'; end if;
  if player_count<2 then return 'rating_review_required'; end if;
  if total>(rule->>'teamMaximum')::integer*(case when rule->>'teamMeasure'='average' then 2 else 1 end) then
    return 'rating_out_of_range';
  end if;
  return 'eligible';
end
$$;

alter function public.sportmap_change_game_pair(text,integer,text,uuid) set schema sportmap;
alter function sportmap.sportmap_change_game_pair(text,integer,text,uuid) rename to change_game_pair_without_rating;
revoke all on function sportmap.change_game_pair_without_rating(text,integer,text,uuid) from public,anon,authenticated,sportmap_discovery_reader;

create function sportmap.change_game_pair_with_rating(
  target_game_id text,expected_revision integer,operation text,target_id uuid,review_missing boolean
) returns text language plpgsql set search_path='' as $$
declare
  g sportmap.games%rowtype;
  r sportmap.game_pair_requests%rowtype;
  decision text;
  outcome text;
begin
  if operation in ('approve','queue') and auth.uid() is not null then
    select * into g from sportmap.games where id=target_game_id and brief ? 'pickleball' for update;
    if found and g.host_user_id=auth.uid() and g.schedule_revision=expected_revision
      and g.status='open' and g.starts_at>clock_timestamp() and sportmap.pair_game_enabled(g) then
      if not public.sportmap_account_access() then return 'forbidden'; end if;
      select * into r from sportmap.game_pair_requests p where p.id=target_id and p.game_id=g.id
        and p.revision=g.schedule_revision and p.status='pending' and p.expires_at>clock_timestamp();
      if found and sportmap.pair_waitlist_eligible(r) then
        decision:=sportmap.pickleball_pair_decision(g,r);
        if decision<>'eligible' and not (decision='rating_review_required' and review_missing is true) then return decision; end if;
      end if;
    end if;
  end if;
  outcome:=sportmap.change_game_pair_without_rating(target_game_id,expected_revision,operation,target_id);
  if decision is not null and outcome in ('approved','queued','offered') then
    insert into sportmap.pickleball_pair_reviews(pair_id,reviewed_by,rating_type,decision)
      values(r.id,auth.uid(),g.brief->'pickleball'->>'ratingType',
        case when decision='eligible' then 'eligible' else 'missing-accepted' end);
  end if;
  if outcome='approved' and operation in ('approve','confirm') then
    -- Both seats receive the same timestamp when the pair is approved.
    -- A later individual request must never inherit the previous pair.
    update sportmap.pickleball_pair_reviews review
      set approved_at=p.requested_at
    from sportmap.game_pair_requests pair
    join sportmap.participations p on p.game_id=pair.game_id and p.player_id=pair.inviter_id
    where review.pair_id=target_id and review.pair_id=pair.id and pair.game_id=target_game_id
      and review.approved_at is null and p.status='confirmed';
  end if;
  return outcome;
end
$$;

create function public.sportmap_change_game_pair(
  target_game_id text,expected_revision integer,operation text,target_id uuid
) returns text language sql security definer set search_path='' as $$
  select sportmap.change_game_pair_with_rating(target_game_id,expected_revision,operation,target_id,false)
$$;

create function public.sportmap_review_pickleball_pair(
  target_game_id text,expected_revision integer,operation text,target_id uuid
) returns text language sql security definer set search_path='' as $$
  select case when operation in ('approve','queue') then
    sportmap.change_game_pair_with_rating(target_game_id,expected_revision,operation,target_id,true)
    else 'forbidden' end
$$;

create function public.sportmap_pickleball_pair_reviews()
returns table(pair_id uuid,decision text)
language sql stable security definer set search_path='' as $$
  select p.id,sportmap.pickleball_pair_decision(g,p)
  from public.sportmap_my_game_pairs_v2() m
  join sportmap.game_pair_requests p on p.id=m.id
  join sportmap.games g on g.id=p.game_id
  where m.role='host' and p.status='pending' and g.brief ? 'pickleball'
    and (g.brief->'pickleball'->>'acceptsNr'='false' or g.brief->'pickleball'->'teamRule'<>'null'::jsonb)
    and public.sportmap_account_access() and sportmap.pair_waitlist_eligible(p)
$$;

alter function public.sportmap_request_slot_v2(text,integer,text) set schema sportmap;
alter function sportmap.sportmap_request_slot_v2(text,integer,text) rename to request_slot_without_rating;
revoke all on function sportmap.request_slot_without_rating(text,integer,text) from public,anon,authenticated,sportmap_discovery_reader;

create function public.sportmap_request_slot_v2(target_game_id text,expected_revision integer,target_position text)
returns text language plpgsql security definer set search_path='' as $$
declare
  g sportmap.games%rowtype;
  plan jsonb;
begin
  if auth.uid() is null then return 'forbidden'; end if;
  select * into g from sportmap.games
    where id=target_game_id and brief ? 'pickleball' for update;
  if found and g.host_user_id<>auth.uid() and g.status='open' and g.starts_at>clock_timestamp()
    and g.schedule_revision=expected_revision and target_position is null
    and exists(select from sportmap.venues v where v.id=g.venue_id and v.is_public) then
    if not public.sportmap_account_access() then return 'forbidden'; end if;
    plan:=g.brief->'pickleball';
    if not exists(select from sportmap.participations p where p.game_id=g.id and p.player_id=auth.uid()
      and p.status in ('pending','confirmed','rejected','needs_reconfirmation','waitlisted','offered')) then
      if plan->'teamRule'<>'null'::jsonb then return 'pair_required'; end if;
      if not (plan->>'acceptsNr')::boolean and not exists(
        select from sportmap.pickleball_ratings p where p.user_id=auth.uid()
          and p.rating_type=plan->>'ratingType' and p.value_milli is not null
      ) then return 'rating_required'; end if;
    end if;
  end if;
  return sportmap.request_slot_without_rating(target_game_id,expected_revision,target_position);
end
$$;

create or replace function public.sportmap_request_slot(target_game_id text,expected_revision integer default 0)
returns text language sql security definer set search_path='' as $$
  select case result.status when 'position_required' then 'unavailable' else result.status end
  from public.sportmap_request_slot_v2(target_game_id,expected_revision,null) as result(status)
$$;

-- Avoid another public admission path for a rated pair or a session that
-- explicitly requires a declaration. Unrated social sessions still take guests.
create function sportmap.pickleball_allows_guest(brief jsonb) returns boolean
language sql immutable set search_path='' as $$
  select not (brief ? 'pickleball') or (brief->'pickleball'->>'acceptsNr'='true'
    and brief->'pickleball'->'teamRule'='null'::jsonb)
$$;

alter function public.sportmap_create_session_v2(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb)
  set schema sportmap;
alter function sportmap.sportmap_create_session_v2(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb)
  rename to create_session_without_rating;
revoke all on function sportmap.create_session_without_rating(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb)
  from public,anon,authenticated,sportmap_discovery_reader;
create function public.sportmap_create_session_v2(
  request_id uuid,target_country text,target_sport_id text,location jsonb,local_start timestamp,
  slots integer,game_level text,game_choices jsonb,game_description text,game_brief jsonb,source_intent uuid,
  game_domain jsonb,goalkeepers integer,outfield_players integer,capacity jsonb,offline_guests jsonb
) returns text language sql security definer set search_path='' as $$
  select case when not public.sportmap_account_access() then 'forbidden'
    when not sportmap.pickleball_allows_guest(game_brief) and offline_guests<>'[]'::jsonb then 'invalid_capacity'
    else sportmap.create_session_without_rating(request_id,target_country,target_sport_id,location,local_start,slots,game_level,
      game_choices,game_description,game_brief,source_intent,game_domain,goalkeepers,outfield_players,capacity,offline_guests) end
$$;

alter function public.sportmap_reserve_guest_seat(text,integer,uuid,text,text) set schema sportmap;
alter function sportmap.sportmap_reserve_guest_seat(text,integer,uuid,text,text) rename to reserve_guest_seat_without_rating;
revoke all on function sportmap.reserve_guest_seat_without_rating(text,integer,uuid,text,text) from public,anon,authenticated,sportmap_discovery_reader;

create function public.sportmap_reserve_guest_seat(
  target_game text,expected_revision integer,seat_id uuid,guest_alias text,guest_position text
) returns text language plpgsql security definer set search_path='' as $$
declare g sportmap.games%rowtype;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  select * into g from sportmap.games where id=target_game and brief ? 'pickleball' and host_user_id=auth.uid() for update;
  if found and not sportmap.pickleball_allows_guest(g.brief) then return 'unavailable'; end if;
  return sportmap.reserve_guest_seat_without_rating(target_game,expected_revision,seat_id,guest_alias,guest_position);
end
$$;

revoke all on function sportmap.pickleball_pair_decision(sportmap.games,sportmap.game_pair_requests),
  sportmap.pickleball_allows_guest(jsonb),sportmap.change_game_pair_with_rating(text,integer,text,uuid,boolean),
  public.sportmap_my_pickleball_ratings(),public.sportmap_save_pickleball_rating(text,integer,integer,uuid),
  public.sportmap_change_game_pair(text,integer,text,uuid),public.sportmap_review_pickleball_pair(text,integer,text,uuid),
  public.sportmap_pickleball_pair_reviews(),public.sportmap_request_slot_v2(text,integer,text),
  public.sportmap_create_session_v2(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb),
  public.sportmap_reserve_guest_seat(text,integer,uuid,text,text)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_my_pickleball_ratings(),public.sportmap_save_pickleball_rating(text,integer,integer,uuid),
  public.sportmap_change_game_pair(text,integer,text,uuid),public.sportmap_review_pickleball_pair(text,integer,text,uuid),
  public.sportmap_pickleball_pair_reviews(),public.sportmap_request_slot_v2(text,integer,text),
  public.sportmap_create_session_v2(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb),
  public.sportmap_reserve_guest_seat(text,integer,uuid,text,text) to authenticated;
notify pgrst,'reload schema';
