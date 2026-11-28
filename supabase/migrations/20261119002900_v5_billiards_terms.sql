create table sportmap.billiards_slot_agreements (
  game_id text not null references sportmap.games on delete cascade,
  player_id uuid not null references auth.users on delete cascade,
  revision integer not null check(revision>=0),
  agreed_at timestamptz not null default clock_timestamp(),
  primary key(game_id,player_id,revision)
);
alter table sportmap.billiards_slot_agreements enable row level security;
revoke all on sportmap.billiards_slot_agreements from public,anon,authenticated,sportmap_discovery_reader;

create function sportmap.billiards_has_handicap(brief jsonb)
returns boolean language sql immutable set search_path='' as $$
  select jsonb_typeof(brief#>'{billiards,handicap}') is not distinct from 'object'
$$;

create function sportmap.billiards_agreement_missing(g sportmap.games,actor uuid)
returns boolean language sql stable set search_path='' as $$
  select sportmap.billiards_has_handicap(g.brief) and not exists(
    select from sportmap.billiards_slot_agreements a where a.game_id=g.id and a.player_id=actor and a.revision=g.schedule_revision)
$$;

-- Participation writes through an older or indirect RPC obey the same consent rule.
create function sportmap.assert_billiards_slot_agreement() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select from sportmap.games g where g.id=new.game_id and sportmap.billiards_agreement_missing(g,new.player_id))
  then raise check_violation using message='Billiards handicap requires consent for this revision'; end if;
  return new;
end
$$;
create trigger billiards_slot_agreement before insert or update of status on sportmap.participations
  for each row when (new.status in ('pending','confirmed','waitlisted','offered')) execute function sportmap.assert_billiards_slot_agreement();

alter function public.sportmap_request_slot_v2(text,integer,text) set schema sportmap;
alter function sportmap.sportmap_request_slot_v2(text,integer,text) rename to request_slot_without_billiards;
alter function public.sportmap_reconfirm_slot(text,integer) set schema sportmap;
alter function sportmap.sportmap_reconfirm_slot(text,integer) rename to reconfirm_slot_without_billiards;

create function sportmap.billiards_consent_required(target_game text,expected_revision integer)
returns boolean language plpgsql volatile set search_path='' as $$
declare g sportmap.games%rowtype;
begin
  if auth.uid() is null or not public.sportmap_account_access() then return false; end if;
  select * into g from sportmap.games g0 where g0.id=target_game and sportmap.billiards_has_handicap(g0.brief) for update;
  return found and g.schedule_revision=expected_revision and g.host_user_id<>auth.uid()
    and g.status='open' and g.starts_at>clock_timestamp()
    and exists(select from sportmap.venues v where v.id=g.venue_id and v.is_public)
    and not sportmap.group_blocked(auth.uid(),g.host_user_id)
    and sportmap.billiards_agreement_missing(g,auth.uid());
end
$$;

create function public.sportmap_request_slot_v2(target_game_id text,expected_revision integer,target_position text)
returns text language sql security definer set search_path='' as $$
  select case when sportmap.billiards_consent_required(target_game_id,expected_revision) then 'billiards_consent_required'
    else sportmap.request_slot_without_billiards(target_game_id,expected_revision,target_position) end
$$;
create function public.sportmap_reconfirm_slot(target_game_id text,expected_revision integer)
returns text language sql security definer set search_path='' as $$
  select case when sportmap.billiards_consent_required(target_game_id,expected_revision) then 'billiards_consent_required'
    else sportmap.reconfirm_slot_without_billiards(target_game_id,expected_revision) end
$$;

create function public.sportmap_accept_billiards_slot(target_game_id text,expected_revision integer,operation text)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  result text;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if not coalesce(operation in ('request','reconfirm'),false) then return 'unavailable'; end if;
  select * into g from sportmap.games g0 where g0.id=target_game_id and sportmap.billiards_has_handicap(g0.brief)
    and g0.host_user_id<>actor and g0.status='open' and g0.starts_at>clock_timestamp()
    and exists(select from sportmap.venues v where v.id=g0.venue_id and v.is_public) for update;
  if not found or not sportmap.guest_seats_enabled(g) or sportmap.group_blocked(actor,g.host_user_id) then return 'unavailable'; end if;
  if g.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  begin
    insert into sportmap.billiards_slot_agreements(game_id,player_id,revision) values(g.id,actor,g.schedule_revision)
      on conflict do nothing;
    result:=case operation when 'request' then sportmap.request_slot_without_billiards(g.id,expected_revision,null)
      else sportmap.reconfirm_slot_without_billiards(g.id,expected_revision) end;
    if not coalesce(result in ('confirmed','pending','waitlisted','offered','needs_reconfirmation','expired'),false)
      then raise sqlstate 'SM529'; end if;
    return result;
  exception when sqlstate 'SM529' then return result;
  end;
end
$$;

create function public.sportmap_my_billiards_reconfirmations()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(p.game_id),'[]'::jsonb)
  from sportmap.participations p join sportmap.games g on g.id=p.game_id join sportmap.venues v on v.id=g.venue_id
  where p.player_id=auth.uid() and p.status='needs_reconfirmation' and g.status='open' and g.starts_at>now()
    and p.offer_expires_at>now() and v.is_public and sportmap.billiards_has_handicap(g.brief)
    and sportmap.guest_seats_enabled(g) and public.sportmap_account_access() and not sportmap.group_blocked(auth.uid(),g.host_user_id)
$$;

create or replace function public.sportmap_reserve_guest_seat(
  target_game text,expected_revision integer,seat_id uuid,guest_alias text,guest_position text
) returns text language plpgsql security definer set search_path='' as $$
declare g sportmap.games%rowtype;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  select * into g from sportmap.games g0 where g0.id=target_game and (g0.brief?'pickleball' or g0.brief?'billiards')
    and g0.host_user_id=auth.uid() for update;
  if found and (not sportmap.pickleball_allows_guest(g.brief) or g.brief#>>'{billiards,program}'='duel') then return 'unavailable'; end if;
  return sportmap.reserve_guest_seat_without_rating(target_game,expected_revision,seat_id,guest_alias,guest_position);
end
$$;

alter function public.sportmap_change_game_pair(text,integer,text,uuid) set schema sportmap;
alter function sportmap.sportmap_change_game_pair(text,integer,text,uuid) rename to change_game_pair_without_billiards;
create function public.sportmap_change_game_pair(target_game_id text,expected_revision integer,operation text,target_id uuid)
returns text language sql security definer set search_path='' as $$
  select case when operation='invite' and public.sportmap_account_access() and exists(
    select from sportmap.games g join sportmap.venues v on v.id=g.venue_id and v.is_public
    where g.id=target_game_id and g.brief#>>'{billiards,program}'='duel'
      and not sportmap.group_blocked(auth.uid(),g.host_user_id))
    then 'unavailable' else sportmap.change_game_pair_without_billiards(target_game_id,expected_revision,operation,target_id) end
$$;

create function public.sportmap_editable_billiards_plan(target_game text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('revision',g.schedule_revision,'plan',g.brief->'billiards','duration',g.brief->'duration',
    'format',g.sport_domain->>'formatId','playing',c.simultaneous,'maximum',c.participant_limit)
  from sportmap.games g join sportmap.session_capacity c on c.game_id=g.id
  where g.id=target_game and g.host_user_id=auth.uid() and g.sport_id='billiards' and g.brief?'billiards'
    and g.status='open' and g.starts_at>now() and public.sportmap_account_access() and sportmap.guest_seats_enabled(g)
$$;

create function public.sportmap_change_billiards_plan(
  target_game text,expected_revision integer,request_id uuid,format_id text,plan jsonb,duration integer,playing integer
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  c sportmap.session_capacity%rowtype;
  receipt sportmap.session_write_receipts%rowtype;
  updated_brief jsonb;
  assessment jsonb;
  discipline text;
  changed_at timestamptz:=clock_timestamp();
  payload bytea:=sha256(convert_to(jsonb_build_array('billiards-plan',target_game,expected_revision,format_id,plan,duration,playing)::text,'UTF8'));
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if request_id is null or not sportmap.valid_billiards_plan(plan) or playing is null
    or (duration is null and plan->'target'='null'::jsonb) or duration not between 15 and 720 then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select * into g from sportmap.games g0 where g0.id=target_game for update;
  if not found or g.host_user_id is distinct from actor or not(g.brief?'billiards') or not sportmap.guest_seats_enabled(g)
  then return 'unavailable'; end if;
  select * into receipt from sportmap.session_write_receipts r
    where r.actor_id=actor and r.request_id=sportmap_change_billiards_plan.request_id;
  if found then return case when receipt.fingerprint=payload then receipt.outcome else 'invalid' end; end if;
  if expected_revision is distinct from g.schedule_revision then return 'stale'; end if;
  if g.status<>'open' or g.starts_at<=changed_at then return 'unavailable'; end if;
  select * into c from sportmap.session_capacity c0 where c0.game_id=g.id;
  select d->>'id' into discipline from sportmap.sport_domain_catalog a
    cross join lateral jsonb_array_elements(a.definition->'disciplines') d
    cross join lateral jsonb_array_elements(d->'formats') f
    where a.sport_id='billiards' and a.version=1 and f->>'id'=format_id;
  if not found or discipline is distinct from plan->>'discipline' or plan->>'program' is distinct from g.brief#>>'{billiards,program}'
    or playing<1 or playing>c.participant_limit or not sportmap.billiards_capacity_matches(plan,c.participant_limit,playing,c.host_plays)
  then return 'invalid'; end if;
  if not sportmap.billiards_venue_permits(g.venue_id,discipline) then return 'incompatible'; end if;
  updated_brief:=(g.brief-'duration')||jsonb_build_object('billiards',plan);
  if duration is not null then updated_brief:=updated_brief||jsonb_build_object('duration',duration); end if;
  assessment:=g.sport_domain||jsonb_build_object('disciplineId',discipline,'formatId',format_id);
  if discipline is distinct from g.sport_domain->>'disciplineId' then
    assessment:=assessment||'{"metrics":{},"context":{}}'::jsonb;
    updated_brief:=updated_brief-'booking';
  end if;
  if not sportmap.valid_sport_assessment('billiards',assessment,'game') then
    assessment:=(assessment-array['systemId','systemVersion','source','min','max'])||'{"requirement":"unknown"}'::jsonb;
  end if;
  if not sportmap.valid_sport_assessment('billiards',assessment,'game') or not sportmap.billiards_assessment_matches(plan,assessment)
    or not sportmap.valid_session_brief('billiards',updated_brief) then return 'invalid'; end if;
  if updated_brief=g.brief and assessment=g.sport_domain and playing=c.simultaneous then return 'unchanged'; end if;
  insert into sportmap.game_schedule_history(game_id,revision,venue_id,starts_at,fee_minor,replaced_at,sport_domain)
  values(g.id,g.schedule_revision,g.venue_id,g.starts_at,g.fee_minor,changed_at,g.sport_domain);
  update sportmap.session_capacity c0 set simultaneous=playing where c0.game_id=g.id;
  update sportmap.games g0 set brief=updated_brief,sport_domain=assessment,schedule_revision=g.schedule_revision+1,
    game_choices=case when g.game_choices?'format' then jsonb_set(g.game_choices,'{format}',to_jsonb(format_id)) else g.game_choices end
    where g0.id=g.id;
  update sportmap.participations p
    set status=case when p.status in ('confirmed','needs_reconfirmation') then 'needs_reconfirmation' else 'schedule_changed' end,
      offer_expires_at=case when p.status in ('confirmed','needs_reconfirmation') then least(g.starts_at,changed_at+interval '24 hours') end
    where p.game_id=g.id and p.status in ('pending','confirmed','needs_reconfirmation','waitlisted','offered');
  insert into sportmap.session_write_receipts values(actor,request_id,payload,'rescheduled');
  return 'rescheduled';
end
$$;

revoke all on function sportmap.billiards_has_handicap(jsonb),sportmap.billiards_agreement_missing(sportmap.games,uuid),
  sportmap.assert_billiards_slot_agreement(),sportmap.billiards_consent_required(text,integer),
  sportmap.request_slot_without_billiards(text,integer,text),sportmap.reconfirm_slot_without_billiards(text,integer),
  sportmap.change_game_pair_without_billiards(text,integer,text,uuid),
  public.sportmap_request_slot_v2(text,integer,text),public.sportmap_reconfirm_slot(text,integer),
  public.sportmap_change_game_pair(text,integer,text,uuid),public.sportmap_accept_billiards_slot(text,integer,text),
  public.sportmap_my_billiards_reconfirmations(),public.sportmap_editable_billiards_plan(text),
  public.sportmap_change_billiards_plan(text,integer,uuid,text,jsonb,integer,integer)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_request_slot_v2(text,integer,text),public.sportmap_reconfirm_slot(text,integer),
  public.sportmap_change_game_pair(text,integer,text,uuid),public.sportmap_accept_billiards_slot(text,integer,text),
  public.sportmap_my_billiards_reconfirmations(),public.sportmap_editable_billiards_plan(text),
  public.sportmap_change_billiards_plan(text,integer,uuid,text,jsonb,integer,integer) to authenticated;
notify pgrst,'reload schema';

create or replace function public.sportmap_reschedule_session(
  request_id uuid, target_game_id text, expected_revision integer, location jsonb, local_start timestamp, game_domain jsonb
) returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  country text;
  place_id text;
  outcome text;
  previous sportmap.session_write_receipts%rowtype;
  payload bytea := sha256(convert_to(jsonb_build_array('reschedule',target_game_id,expected_revision,location,local_start,game_domain)::text,'UTF8'));
begin
  if actor is null or not public.sportmap_account_access() or not sportmap.aa_profile_policy() then return 'forbidden'; end if;
  if request_id is null then return 'invalid'; end if;

  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:' || actor || ':' || request_id, 0));
  select * into game from sportmap.games where id = target_game_id for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  select c.country_code into country from sportmap.venues v join sportmap.cities c on c.id = v.city_id where v.id = game.venue_id;
  if sportmap.session_location_capability(country) is distinct from 1 then return 'forbidden'; end if;

  select * into previous from sportmap.session_write_receipts r where r.actor_id = actor and r.request_id = sportmap_reschedule_session.request_id;
  if found then return case when previous.fingerprint = payload then previous.outcome else 'invalid' end; end if;
  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;

  begin
    place_id := case when location is null then game.venue_id
      else sportmap.resolve_session_place(location, game.id, game.sport_id, country) end;
    if place_id is null then return 'invalid_location'; end if;
    if game.brief?'billiards' then
      if not sportmap.billiards_assessment_matches(game.brief->'billiards',game_domain) then
        outcome:='invalid'; raise sqlstate 'SM501';
      end if;
      if not sportmap.billiards_venue_permits(place_id,game_domain->>'disciplineId') then
        outcome:='incompatible_billiards_table'; raise sqlstate 'SM501';
      end if;
    end if;
    outcome := public.sportmap_reschedule_game_v2(game.id, expected_revision, place_id, local_start, game_domain);
    if outcome not in ('rescheduled', 'unchanged') or outcome is null then raise sqlstate 'SM501'; end if;
    if outcome = 'rescheduled' then
      update sportmap.game_schedule_history set sport_domain = game.sport_domain
      where game_id = game.id and revision = game.schedule_revision;
    end if;
    if place_id <> game.venue_id then
      update sportmap.games set brief = brief - 'booking' where id = game.id;
    end if;
    insert into sportmap.session_write_receipts values (actor, request_id, payload, outcome);
    return outcome;
  exception when sqlstate 'SM501' then
    return outcome;
  end;
end
$$;

create or replace function public.sportmap_court_rotation(target_game text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  game sportmap.games%rowtype;
  sheet sportmap.session_court_rotations%rowtype;
  plan jsonb;
  present jsonb;
  running jsonb;
  people jsonb;
  can_edit boolean;
  can_run boolean;
  players_per_side integer;
  retained jsonb:='{}'::jsonb;
begin
  if not public.sportmap_account_access() then return null; end if;
  select * into game from sportmap.games g where g.id=target_game;
  if not found or not sportmap.can_read_court_rotation(game,actor) then return null; end if;
  select * into sheet from sportmap.session_court_rotations r where r.game_id=game.id;
  plan:=sportmap.session_court_plan(game);
  can_edit:=actor=game.host_user_id;
  players_per_side:=sportmap.court_players_per_side(game,plan);
  if can_edit and plan->>'rotation'='winner-stays' then
    select coalesce(jsonb_object_agg(a.key,a.value),'{}') into retained
    from (select r.assignments,r.winners from sportmap.session_court_rounds r
      where r.game_id=game.id and r.revision=game.schedule_revision order by r.round_number desc limit 1) last_round
    cross join lateral jsonb_each(last_round.assignments) a
    where last_round.winners->>(a.value->>'court')=a.value->>'side';
  end if;
  can_run:=can_edit and sportmap.court_rotation_can_run(game);
  present:=case when sheet.revision=game.schedule_revision then sheet.present else '{}'::jsonb end;
  running:=case when sheet.revision=game.schedule_revision then sheet.running end;
  select coalesce(jsonb_agg(jsonb_build_object(
    'key',s.seat_key,
    'label',case when s.user_id=actor then 'Bạn' when s.user_id=game.host_user_id then 'Chủ buổi'
      when s.user_id is null then case when can_edit then s.guest_alias else 'Khách '||s.number end
      else coalesce(nullif(p.display_name,''),'Người chơi '||s.number) end,
    'status',coalesce(present->>s.seat_key,'absent'),
    'pick',running->s.seat_key,
    'played',(select count(*)::integer from sportmap.session_court_rounds r where r.game_id=game.id and r.assignments ? s.seat_key),
    'pairedWith',case when can_edit and plan->>'mode'='fixed' then
      (select case when pair.first_seat=s.seat_key then pair.second_seat else pair.first_seat end
       from sportmap.badminton_pair_seats(game) pair where s.seat_key in (pair.first_seat,pair.second_seat) limit 1) end
    ,'pickleballRating',case when can_edit and game.sport_id='pickleball' and s.user_id is not null then
      jsonb_build_object('type',plan->>'ratingType','declared',pr.user_id is not null,'value',pr.value_milli) end
  ) order by s.number),'[]'::jsonb) into people
  from (select a.*,row_number() over(order by a.seat_order,a.seat_key) number from sportmap.active_session_seats(game) a) s
  left join sportmap.player_profiles p on p.user_id=s.user_id and (p.user_id=actor or sportmap.aa_public_recipient(actor,p.id)=p.user_id)
  left join sportmap.pickleball_ratings pr on can_edit and game.sport_id='pickleball'
    and pr.user_id=s.user_id and pr.rating_type=plan->>'ratingType'
  where (can_edit or present ? s.seat_key or s.user_id=actor) and not sportmap.group_blocked(actor,s.user_id);
  return jsonb_build_object('title',game.title_vi,'revision',game.schedule_revision,'version',coalesce(sheet.version,0),
    'resource',case when game.sport_id='billiards' then 'table' else 'court' end,
    'canEdit',can_edit,'canRun',can_run,'running',running is not null,'mode',plan->>'mode','courts',plan->'courts',
    'playersPerSide',players_per_side,'winnerStays',coalesce(plan->>'rotation'='winner-stays',false),'retained',retained,
    'liveCourts',case when can_edit then (
      select coalesce(jsonb_agg(court order by court),'[]') from (
        select distinct (a.value->>'court')::integer court from jsonb_each(running) a
      ) active_courts
    ) else '[]'::jsonb end,
    'simultaneous',(select c.simultaneous from sportmap.session_capacity c where c.game_id=game.id),
    'rounds',(select count(*)::integer from sportmap.session_court_rounds r where r.game_id=game.id),
    'people',people);
end
$$;
