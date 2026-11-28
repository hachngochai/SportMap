create table sportmap.cycling_entries (
  game_id text not null references sportmap.games on delete cascade,
  player_id uuid not null references auth.users on delete cascade,
  revision integer not null check(revision>=0),
  bike text not null check(bike in ('road','hybrid','gravel','mtb')),
  electric boolean not null,
  arrival text not null check(arrival in ('start','waypoint')),
  approved_waypoint jsonb check(approved_waypoint is null or jsonb_typeof(approved_waypoint)='object'),
  approved_electric boolean not null default false,
  review text check(review in ('requested','declined')),
  review_token uuid,
  primary key(game_id,player_id)
);
alter table sportmap.cycling_entries enable row level security;
revoke all on sportmap.cycling_entries from public,anon,authenticated,sportmap_discovery_reader;

alter table sportmap.user_notifications drop constraint user_notifications_kind_check;
alter table sportmap.user_notifications add constraint user_notifications_kind_check
  check(kind in ('reminder','direct_message','game_message','intent_converted','attendance','report_reviewed',
    'team_invite','team_match','pickleball_pair_released','activity_left_early','cycling_review_requested','cycling_review_decided'));

create function sportmap.ride_entry_valid(plan jsonb,bike text,electric boolean,arrival text)
returns boolean language sql immutable set search_path='' as $$
  select coalesce(plan->'bikes'?bike and electric is not null and (not electric or plan->>'electric'<>'excluded')
    and (arrival='start' or arrival='waypoint' and jsonb_typeof(plan->'waypoint')='object'),false)
$$;

create function sportmap.ride_entry_needs_host(plan jsonb,e sportmap.cycling_entries)
returns boolean language sql immutable set search_path='' as $$
  select (e.arrival='waypoint' and e.approved_waypoint is distinct from plan->'waypoint')
    or (e.electric and plan->>'electric'='host-review' and not e.approved_electric)
$$;

create function sportmap.assert_cycling_entry() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  g sportmap.games%rowtype;
  e sportmap.cycling_entries%rowtype;
  plan jsonb;
begin
  select * into g from sportmap.games x where x.id=new.game_id and x.sport_id='cycling' and x.brief?'cycling' for update;
  if not found then return new; end if;
  plan:=g.brief->'cycling';
  select * into e from sportmap.cycling_entries x where x.game_id=g.id and x.player_id=new.player_id;
  if not found or e.revision<>g.schedule_revision or not sportmap.ride_entry_valid(plan,e.bike,e.electric,e.arrival)
    or sportmap.group_blocked(new.player_id,g.host_user_id)
    or exists(select from sportmap.account_restrictions r where r.user_id=new.player_id)
  then raise check_violation using message='A current cycling entry is required'; end if;
  if new.status in ('offered','confirmed') and sportmap.ride_entry_needs_host(plan,e) then
    if tg_op='UPDATE' and old.status='pending' and new.status='confirmed' and auth.uid()=g.host_user_id then
      update sportmap.cycling_entries x set approved_waypoint=case when e.arrival='waypoint' then plan->'waypoint' end,
        approved_electric=e.electric and plan->>'electric'='host-review'
        where x.game_id=g.id and x.player_id=new.player_id;
    else
      raise check_violation using message='The organizer must approve this cycling entry';
    end if;
  end if;
  return new;
end
$$;
create trigger cycling_admission before insert or update of status on sportmap.participations for each row
  when(new.status in ('pending','waitlisted','offered','confirmed')) execute function sportmap.assert_cycling_entry();

create function sportmap.prepare_cycling_entry(g sportmap.games,target_bike text,uses_electric boolean,
  arrival_mode text,operation text) returns text language plpgsql set search_path='' as $$
declare
  actor uuid:=auth.uid();
  old_entry sportmap.cycling_entries%rowtype;
  next_entry sportmap.cycling_entries%rowtype;
  slot_status text;
  plan jsonb:=g.brief->'cycling';
begin
  if not sportmap.ride_entry_valid(plan,target_bike,uses_electric,arrival_mode) then return 'cycling_bike_unavailable'; end if;
  select * into old_entry from sportmap.cycling_entries e where e.game_id=g.id and e.player_id=actor;
  select p.status into slot_status from sportmap.participations p where p.game_id=g.id and p.player_id=actor;
  if operation='request' and slot_status='needs_reconfirmation' then return slot_status; end if;

  if old_entry.revision=g.schedule_revision and slot_status in ('confirmed','offered','pending','waitlisted','needs_reconfirmation') then
    if (old_entry.bike,old_entry.electric,old_entry.arrival) is not distinct from (target_bike,uses_electric,arrival_mode) then
      if operation='guest' and sportmap.ride_entry_needs_host(plan,old_entry) then return 'cycling_review_required'; end if;
      if operation='reconfirm' and old_entry.review='declined' then return 'cycling_review_required'; end if;
      return 'ready';
    end if;
    if operation<>'reconfirm' or slot_status<>'needs_reconfirmation' then return 'cycling_entry_selected'; end if;
  end if;
  if operation='reconfirm' and not coalesce(slot_status in ('needs_reconfirmation','confirmed'),false)
    then return 'unavailable'; end if;

  next_entry.game_id:=g.id;
  next_entry.player_id:=actor;
  next_entry.revision:=g.schedule_revision;
  next_entry.bike:=target_bike;
  next_entry.electric:=uses_electric;
  next_entry.arrival:=arrival_mode;
  next_entry.approved_electric:=false;
  if operation='guest' and sportmap.ride_entry_needs_host(plan,next_entry)
    then return 'cycling_review_required'; end if;
  insert into sportmap.cycling_entries as e values(next_entry.*)
  on conflict(game_id,player_id) do update set revision=excluded.revision,bike=excluded.bike,electric=excluded.electric,
    arrival=excluded.arrival,approved_waypoint=excluded.approved_waypoint,approved_electric=excluded.approved_electric,
    review=null,review_token=null;
  return 'ready';
end
$$;

create function sportmap.cycling_entry_missing(target_game text,expected_revision integer)
returns boolean language sql stable set search_path='' as $$
  select exists(select from sportmap.games g join sportmap.venues v on v.id=g.venue_id and v.is_public
    where g.id=target_game and g.brief?'cycling' and g.schedule_revision=expected_revision and g.host_user_id<>auth.uid()
      and g.status='open' and g.starts_at>now()
      and not exists(select from sportmap.cycling_entries e where e.game_id=g.id and e.player_id=auth.uid()
        and e.revision=g.schedule_revision))
$$;

create function sportmap.cycling_reconfirmation_needs_host(target_game text,expected_revision integer)
returns boolean language sql stable set search_path='' as $$
  select exists(select from sportmap.games g join sportmap.cycling_entries e on e.game_id=g.id and e.revision=g.schedule_revision
    where g.id=target_game and g.schedule_revision=expected_revision and e.player_id=auth.uid()
      and sportmap.ride_entry_needs_host(g.brief->'cycling',e))
$$;

create or replace function public.sportmap_request_slot_v2(target_game_id text,expected_revision integer,target_position text)
returns text language sql security definer set search_path='' as $$
  select case when not public.sportmap_account_access() then 'forbidden'
    when exists(select from sportmap.games g where g.id=target_game_id and sportmap.is_activity_session(g)
      and sportmap.group_blocked(auth.uid(),g.host_user_id)) then 'unavailable'
    when sportmap.cycling_entry_missing(target_game_id,expected_revision) then 'cycling_entry_required'
    when sportmap.activity_group_choice_pending(target_game_id,expected_revision) then 'activity_group_required'
    when sportmap.billiards_consent_required(target_game_id,expected_revision) then 'billiards_consent_required'
    else sportmap.request_slot_without_billiards(target_game_id,expected_revision,target_position) end
$$;
create or replace function public.sportmap_reconfirm_slot(target_game_id text,expected_revision integer)
returns text language sql security definer set search_path='' as $$
  select case when not public.sportmap_account_access() then 'forbidden'
    when exists(select from sportmap.games g where g.id=target_game_id and sportmap.is_activity_session(g)
      and sportmap.group_blocked(auth.uid(),g.host_user_id)) then 'unavailable'
    when sportmap.cycling_entry_missing(target_game_id,expected_revision) then 'cycling_entry_required'
    when sportmap.cycling_reconfirmation_needs_host(target_game_id,expected_revision) then 'cycling_review_required'
    when sportmap.activity_group_choice_pending(target_game_id,expected_revision) then 'activity_group_required'
    when sportmap.billiards_consent_required(target_game_id,expected_revision) then 'billiards_consent_required'
    else sportmap.reconfirm_slot_without_billiards(target_game_id,expected_revision) end
$$;

alter function public.sportmap_set_activity_group(text,integer,uuid,text) set schema sportmap;
alter function sportmap.sportmap_set_activity_group(text,integer,uuid,text) rename to set_activity_group_without_entry;
create function public.sportmap_set_activity_group(target_game_id text,expected_revision integer,chosen_group uuid,operation text)
returns text language sql security definer set search_path='' as $$
  select case when not public.sportmap_account_access() then 'forbidden'
    when sportmap.cycling_entry_missing(target_game_id,expected_revision) then 'cycling_entry_required'
    else sportmap.set_activity_group_without_entry(target_game_id,expected_revision,chosen_group,operation) end
$$;

alter function public.sportmap_claim_activity_guest_seat(text,uuid,uuid) set schema sportmap;
alter function sportmap.sportmap_claim_activity_guest_seat(text,uuid,uuid) rename to claim_activity_guest_without_cycling;
create function public.sportmap_claim_activity_guest_seat(target_game text,link_token uuid,chosen_group uuid)
returns text language sql security definer set search_path='' as $$
  select case when not public.sportmap_account_access() then 'forbidden'
    when exists(select from sportmap.games g where g.id=target_game and sportmap.cycling_entry_missing(g.id,g.schedule_revision))
      then 'cycling_entry_required'
    when exists(select from sportmap.games g where g.id=target_game
      and sportmap.cycling_reconfirmation_needs_host(g.id,g.schedule_revision)) then 'cycling_review_required'
    else sportmap.claim_activity_guest_without_cycling(target_game,link_token,chosen_group) end
$$;

alter function public.sportmap_decide_slot(text,uuid,boolean,integer) set schema sportmap;
alter function sportmap.sportmap_decide_slot(text,uuid,boolean,integer) rename to decide_slot_without_cycling;
create function public.sportmap_decide_slot(target_game_id text,target_player_id uuid,approve boolean,expected_revision integer default 0)
returns text language sql security definer set search_path='' as $$
  select case when not public.sportmap_account_access() then 'forbidden'
    when approve and exists(select from sportmap.games g where g.id=target_game_id and g.host_user_id=auth.uid()
      and g.brief?'cycling' and g.schedule_revision=expected_revision and (
        sportmap.group_blocked(auth.uid(),target_player_id)
        or exists(select from sportmap.account_restrictions r where r.user_id=target_player_id))) then 'unavailable'
    else sportmap.decide_slot_without_cycling(target_game_id,target_player_id,approve,expected_revision) end
$$;

create function public.sportmap_set_cycling_entry(target_game text,expected_revision integer,target_bike text,
  uses_electric boolean,arrival_mode text,chosen_group uuid,operation text)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  result text;
  requires_host boolean;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if not coalesce(operation in ('request','reconfirm'),false) then return 'unavailable'; end if;
  select * into g from sportmap.games x where x.id=target_game and x.brief?'cycling' and x.status='open'
    and x.starts_at>clock_timestamp() and x.host_user_id<>actor for update;
  if not found or not sportmap.guest_seats_enabled(g) or sportmap.group_blocked(actor,g.host_user_id) then return 'unavailable'; end if;
  if expected_revision is distinct from g.schedule_revision then return 'stale'; end if;
  if sportmap.session_activity_groups(g) is not null and chosen_group is null then return 'activity_group_required'; end if;
  if operation='reconfirm' then
    perform sportmap.advance_waitlist(g.id);
    if exists(select from sportmap.participations p where p.game_id=g.id and p.player_id=actor and p.status='expired')
      then return 'expired'; end if;
  end if;

  begin
    result:=sportmap.prepare_cycling_entry(g,target_bike,uses_electric,arrival_mode,operation);
    if result<>'ready' then return result; end if;
    select sportmap.ride_entry_needs_host(g.brief->'cycling',e) into requires_host
      from sportmap.cycling_entries e where e.game_id=g.id and e.player_id=actor;
    if operation='reconfirm' and requires_host then
      if sportmap.session_activity_groups(g) is not null then
        if not sportmap.activity_group_has_room(g,chosen_group,actor) then
          result:='activity_group_full'; raise sqlstate 'SM535';
        end if;
        insert into sportmap.activity_group_selections as s(game_id,player_id,group_id,revision)
          values(g.id,actor,chosen_group,g.schedule_revision)
          on conflict(game_id,player_id) do update set group_id=excluded.group_id,revision=excluded.revision,chosen_at=clock_timestamp()
          where (s.group_id,s.revision) is distinct from (excluded.group_id,excluded.revision);
      end if;
      update sportmap.cycling_entries e set review='requested',review_token=gen_random_uuid()
        where e.game_id=g.id and e.player_id=actor and e.review is distinct from 'requested';
      insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
        values(g.host_user_id,'cycling_review_requested','/my-games#activity-action',
          'cycling-review-request:'||g.id||':'||g.schedule_revision||':'||actor) on conflict do nothing;
      return 'cycling_host_pending';
    end if;
    if sportmap.session_activity_groups(g) is not null then
      result:=sportmap.set_activity_group_without_entry(g.id,expected_revision,chosen_group,operation);
    elsif operation='request' then
      result:=sportmap.request_slot_without_billiards(g.id,expected_revision,null);
    else
      result:=sportmap.reconfirm_slot_without_billiards(g.id,expected_revision);
    end if;
    if result='waitlisted' and requires_host then
      -- Optional waypoint and e-bike approval always require an explicit host action.
      -- Pending occupies no seat. It cannot be advanced by the offer job.
      update sportmap.participations p set status='pending' where p.game_id=g.id and p.player_id=actor;
      return 'pending';
    end if;
    if not coalesce(result in ('pending','confirmed','waitlisted','offered','needs_reconfirmation','expired'),false)
      then raise sqlstate 'SM535'; end if;
    return result;
  exception when sqlstate 'SM535' then return result;
  end;
end
$$;

create function public.sportmap_review_cycling_reconfirmation(target_game text,expected_revision integer,target_player uuid,expected_token uuid,approve boolean)
returns text language plpgsql security definer set search_path='' as $$
declare
  g sportmap.games%rowtype;
  e sportmap.cycling_entries%rowtype;
  entry_status text;
  plan jsonb;
begin
  if not public.sportmap_account_access() or approve is null then return 'forbidden'; end if;
  select * into g from sportmap.games x where x.id=target_game and x.brief?'cycling' and x.host_user_id=auth.uid() for update;
  if not found or not sportmap.guest_seats_enabled(g) or g.status<>'open' or g.starts_at<=clock_timestamp()
    or sportmap.group_blocked(auth.uid(),target_player)
    or exists(select from sportmap.account_restrictions r where r.user_id=target_player) then return 'unavailable'; end if;
  if g.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  perform sportmap.advance_waitlist(g.id);
  select * into e from sportmap.cycling_entries x where x.game_id=g.id and x.player_id=target_player and x.revision=g.schedule_revision;
  if not found then return 'unavailable'; end if;
  if expected_token is null or e.review_token is distinct from expected_token then return 'stale'; end if;
  select p.status into entry_status from sportmap.participations p where p.game_id=g.id and p.player_id=target_player;
  if entry_status='confirmed' and approve then return 'confirmed'; end if;
  if entry_status='expired' then return 'expired'; end if;
  if entry_status is distinct from 'needs_reconfirmation' then return 'unavailable'; end if;
  if e.review='declined' and not approve then return 'cycling_review_declined'; end if;
  if e.review is distinct from 'requested' then return 'unavailable'; end if;
  plan:=g.brief->'cycling';
  if approve then
    if not sportmap.activity_player_group_available(g,e.player_id) then return 'activity_group_full'; end if;
    update sportmap.cycling_entries x set review=null,approved_waypoint=case when e.arrival='waypoint' then plan->'waypoint' end,
      approved_electric=e.electric and plan->>'electric'='host-review'
      where x.game_id=g.id and x.player_id=target_player;
    update sportmap.participations p set status='confirmed',offer_expires_at=null where p.game_id=g.id and p.player_id=target_player;
  else
    update sportmap.cycling_entries x set review='declined' where x.game_id=g.id and x.player_id=target_player;
  end if;
  insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
    values(target_player,'cycling_review_decided','/my-games#slot-'||g.id,
      'cycling-review-result:'||e.review_token) on conflict do nothing;
  return case when approve then 'confirmed' else 'cycling_review_declined' end;
end
$$;

create function public.sportmap_claim_cycling_guest_seat(target_game text,link_token uuid,target_bike text,uses_electric boolean,chosen_group uuid)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  guest sportmap.game_guest_seats%rowtype;
  result text;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if link_token is null then return 'invalid'; end if;
  select * into g from sportmap.games x where x.id=target_game and x.brief?'cycling' and x.status='open'
    and x.starts_at>clock_timestamp() and x.host_user_id<>actor for update;
  if not found or not sportmap.guest_seats_enabled(g) or sportmap.group_blocked(actor,g.host_user_id) then return 'unavailable'; end if;
  select * into guest from sportmap.game_guest_seats s where s.game_id=g.id and s.token_digest=sha256(convert_to(link_token::text,'UTF8'));
  if not found or guest.state='released' then return 'unavailable'; end if;
  if guest.link_revision is distinct from g.schedule_revision then return 'stale'; end if;
  if guest.state='linked' then return sportmap.claim_guest_without_group(target_game,link_token); end if;
  if guest.link_expires_at<=clock_timestamp() then return 'expired'; end if;

  begin
    result:=sportmap.prepare_cycling_entry(g,target_bike,uses_electric,'start','guest');
    if result<>'ready' then return result; end if;
    result:=public.sportmap_claim_activity_guest_seat(g.id,link_token,chosen_group);
    if result is distinct from 'linked' then raise sqlstate 'SM536'; end if;
    return result;
  exception when sqlstate 'SM536' then return result;
  end;
end
$$;

create function public.sportmap_my_cycling_entry(target_game text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('bike',e.bike,'electric',e.electric,'arrival',e.arrival,
    'review',case when e.revision=g.schedule_revision then e.review end)
  from sportmap.cycling_entries e join sportmap.games g on g.id=e.game_id
  where e.game_id=target_game and e.player_id=auth.uid() and public.sportmap_account_access()
    and sportmap.guest_seats_enabled(g) and not sportmap.group_blocked(auth.uid(),g.host_user_id)
$$;

create function public.sportmap_host_cycling_entries()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('gameId',g.id,'playerId',p.player_id,'bike',e.bike,
    'electric',e.electric,'arrival',e.arrival,'waypoint',g.brief#>>'{cycling,waypoint,label}',
    'title',g.title_vi,'revision',g.schedule_revision,'reviewToken',e.review_token,
    'review',case when p.status='needs_reconfirmation' then 'requested' end) order by g.starts_at,p.requested_at),'[]'::jsonb)
  from sportmap.games g join sportmap.cycling_entries e on e.game_id=g.id and e.revision=g.schedule_revision
  join sportmap.participations p on p.game_id=e.game_id and p.player_id=e.player_id
  where g.host_user_id=auth.uid() and public.sportmap_account_access() and g.status='open' and g.starts_at>now()
    and (p.status='pending' or p.status='needs_reconfirmation' and p.offer_expires_at>now() and e.review='requested')
    and sportmap.guest_seats_enabled(g) and not sportmap.group_blocked(auth.uid(),p.player_id)
$$;

revoke all on function sportmap.ride_entry_valid(jsonb,text,boolean,text),sportmap.ride_entry_needs_host(jsonb,sportmap.cycling_entries),
  sportmap.assert_cycling_entry(),sportmap.prepare_cycling_entry(sportmap.games,text,boolean,text,text),
  sportmap.cycling_entry_missing(text,integer),sportmap.set_activity_group_without_entry(text,integer,uuid,text),
  sportmap.cycling_reconfirmation_needs_host(text,integer),public.sportmap_review_cycling_reconfirmation(text,integer,uuid,uuid,boolean),
  sportmap.claim_activity_guest_without_cycling(text,uuid,uuid),sportmap.decide_slot_without_cycling(text,uuid,boolean,integer),
  public.sportmap_claim_activity_guest_seat(text,uuid,uuid),public.sportmap_decide_slot(text,uuid,boolean,integer),
  public.sportmap_set_activity_group(text,integer,uuid,text),public.sportmap_set_cycling_entry(text,integer,text,boolean,text,uuid,text),
  public.sportmap_claim_cycling_guest_seat(text,uuid,text,boolean,uuid),public.sportmap_my_cycling_entry(text),
  public.sportmap_host_cycling_entries() from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_set_activity_group(text,integer,uuid,text),public.sportmap_set_cycling_entry(text,integer,text,boolean,text,uuid,text),
  public.sportmap_review_cycling_reconfirmation(text,integer,uuid,uuid,boolean),
  public.sportmap_claim_activity_guest_seat(text,uuid,uuid),public.sportmap_decide_slot(text,uuid,boolean,integer),
  public.sportmap_claim_cycling_guest_seat(text,uuid,text,boolean,uuid),public.sportmap_my_cycling_entry(text),public.sportmap_host_cycling_entries()
  to authenticated;

notify pgrst,'reload schema';
