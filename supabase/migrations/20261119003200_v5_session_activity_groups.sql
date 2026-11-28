create table sportmap.activity_group_selections (
  game_id text not null references sportmap.games on delete cascade,
  player_id uuid not null references auth.users on delete cascade,
  group_id uuid not null,
  revision integer not null check(revision>=0),
  chosen_at timestamptz not null default clock_timestamp(),
  primary key(game_id,player_id)
);
create index activity_groups_by_choice on sportmap.activity_group_selections(game_id,group_id);
alter table sportmap.activity_group_selections enable row level security;
revoke all on sportmap.activity_group_selections from public,anon,authenticated,sportmap_discovery_reader;

create function sportmap.session_activity_groups(g sportmap.games)
returns jsonb language sql immutable set search_path='' as $$
  select case when g.brief#>>'{running,goal,kind}'='groups' then g.brief#>'{running,goal,groups}' end
$$;

create function sportmap.is_activity_session(g sportmap.games)
returns boolean language sql immutable set search_path='' as $$
  select g.sport_id in ('running','cycling','swimming') and g.brief?g.sport_id
$$;

create function sportmap.activity_group_has_room(g sportmap.games,chosen uuid,player uuid)
returns boolean language sql stable set search_path='' as $$
  select exists(
    select from jsonb_array_elements(sportmap.session_activity_groups(g)) option
    where (option->>'id')::uuid=chosen and (option->>'quota' is null or (option->>'quota')::integer>(
      select count(*) from sportmap.activity_group_selections s
      join sportmap.participations p on p.game_id=s.game_id and p.player_id=s.player_id
      where s.game_id=g.id and s.group_id=chosen and s.player_id is distinct from player
        and (p.status='confirmed' or p.status in ('offered','needs_reconfirmation') and p.offer_expires_at>now())
    ))
  )
$$;

create function sportmap.activity_player_group_available(g sportmap.games,player uuid)
returns boolean language sql stable set search_path='' as $$
  select case when sportmap.session_activity_groups(g) is null then true
    else exists(select from sportmap.activity_group_selections s
      where s.game_id=g.id and s.player_id=player and s.revision=g.schedule_revision
        and not sportmap.group_blocked(player,g.host_user_id)
        and not exists(select from sportmap.account_restrictions r where r.user_id=player)
        and sportmap.activity_group_has_room(g,s.group_id,player)) end
$$;

create function sportmap.activity_group_choice_pending(target_game text,expected_revision integer)
returns boolean language plpgsql volatile set search_path='' as $$
declare g sportmap.games%rowtype;
begin
  if not public.sportmap_account_access() then return false; end if;
  select * into g from sportmap.games g0 where g0.id=target_game and sportmap.session_activity_groups(g0) is not null for update;
  return found and g.schedule_revision=expected_revision and g.status='open' and g.starts_at>clock_timestamp()
    and g.host_user_id<>auth.uid() and not sportmap.group_blocked(auth.uid(),g.host_user_id)
    and exists(select from sportmap.venues v where v.id=g.venue_id and v.is_public)
    and not exists(select from sportmap.activity_group_selections s
      where s.game_id=g.id and s.player_id=auth.uid() and s.revision=g.schedule_revision);
end
$$;

create or replace function public.sportmap_request_slot_v2(target_game_id text,expected_revision integer,target_position text)
returns text language sql security definer set search_path='' as $$
  select case when not public.sportmap_account_access() then 'forbidden'
    when exists(select from sportmap.games g where g.id=target_game_id and sportmap.session_activity_groups(g) is not null
      and sportmap.group_blocked(auth.uid(),g.host_user_id)) then 'unavailable'
    when sportmap.activity_group_choice_pending(target_game_id,expected_revision) then 'activity_group_required'
    when sportmap.billiards_consent_required(target_game_id,expected_revision) then 'billiards_consent_required'
    else sportmap.request_slot_without_billiards(target_game_id,expected_revision,target_position) end
$$;
create or replace function public.sportmap_reconfirm_slot(target_game_id text,expected_revision integer)
returns text language sql security definer set search_path='' as $$
  select case when not public.sportmap_account_access() then 'forbidden'
    when exists(select from sportmap.games g where g.id=target_game_id and sportmap.session_activity_groups(g) is not null
      and sportmap.group_blocked(auth.uid(),g.host_user_id)) then 'unavailable'
    when sportmap.activity_group_choice_pending(target_game_id,expected_revision) then 'activity_group_required'
    when sportmap.billiards_consent_required(target_game_id,expected_revision) then 'billiards_consent_required'
    else sportmap.reconfirm_slot_without_billiards(target_game_id,expected_revision) end
$$;

create function sportmap.assert_activity_group_capacity() returns trigger
language plpgsql security definer set search_path='' as $$
declare g sportmap.games%rowtype;
begin
  select * into g from sportmap.games g0 where g0.id=new.game_id and sportmap.session_activity_groups(g0) is not null for update;
  if found and not sportmap.activity_player_group_available(g,new.player_id)
    then raise check_violation using message='A current activity group with room is required for this slot'; end if;
  return new;
end
$$;
create trigger activity_confirmed_group before insert or update of status on sportmap.participations
  for each row when (new.status in ('confirmed','offered'))
  execute function sportmap.assert_activity_group_capacity();

create function public.sportmap_set_activity_group(
  target_game_id text,expected_revision integer,chosen_group uuid,operation text
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  existing sportmap.activity_group_selections%rowtype;
  slot_status text;
  result text;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if chosen_group is null or not coalesce(operation in ('request','move','reconfirm'),false) then return 'unavailable'; end if;
  select * into g from sportmap.games g0 where g0.id=target_game_id and g0.status='open' and g0.starts_at>clock_timestamp()
    and g0.host_user_id<>actor and sportmap.session_activity_groups(g0) is not null
    and exists(select from sportmap.venues v where v.id=g0.venue_id and v.is_public) for update;
  if not found or not sportmap.guest_seats_enabled(g) or sportmap.group_blocked(actor,g.host_user_id) then return 'unavailable'; end if;
  if g.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  select p.status into slot_status from sportmap.participations p where p.game_id=g.id and p.player_id=actor;
  select * into existing from sportmap.activity_group_selections s where s.game_id=g.id and s.player_id=actor;
  if operation='request' and slot_status in ('pending','confirmed','offered','waitlisted','needs_reconfirmation')
    and existing.revision=g.schedule_revision and existing.group_id is distinct from chosen_group then return 'activity_group_selected'; end if;
  if operation='move' and (not coalesce(slot_status in ('pending','confirmed','offered','waitlisted'),false)
    or existing.revision is distinct from g.schedule_revision) then return 'unavailable'; end if;
  if operation='reconfirm' and not coalesce(slot_status in ('confirmed','needs_reconfirmation'),false) then return 'unavailable'; end if;
  if not exists(select from jsonb_array_elements(sportmap.session_activity_groups(g)) c where (c->>'id')::uuid=chosen_group)
    then return 'activity_group_required'; end if;
  if not sportmap.activity_group_has_room(g,chosen_group,actor) then return 'activity_group_full'; end if;

  begin
    insert into sportmap.activity_group_selections as s(game_id,player_id,group_id,revision)
      values(g.id,actor,chosen_group,g.schedule_revision)
      on conflict(game_id,player_id) do update set group_id=excluded.group_id,revision=excluded.revision,chosen_at=clock_timestamp()
      where (s.group_id,s.revision) is distinct from (excluded.group_id,excluded.revision);
    if operation='move' then
      perform sportmap.advance_waitlist(g.id);
      return 'activity_group_saved';
    end if;
    result:=case operation when 'request' then sportmap.request_slot_without_billiards(g.id,expected_revision,null)
      else sportmap.reconfirm_slot_without_billiards(g.id,expected_revision) end;
    if not coalesce(result in ('pending','confirmed','waitlisted','offered','needs_reconfirmation','expired'),false)
      then raise sqlstate 'SM532'; end if;
    return result;
  exception when sqlstate 'SM532' then return result;
  end;
end
$$;

create function public.sportmap_my_activity_groups()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('gameId',g.id,
    'current',s.revision is not distinct from g.schedule_revision,
    'grouped',sportmap.session_activity_groups(g) is not null,
    'groupAvailable',s.group_id is null or sportmap.activity_group_has_room(g,s.group_id,p.player_id))),'[]'::jsonb)
  from sportmap.participations p join sportmap.games g on g.id=p.game_id join sportmap.venues v on v.id=g.venue_id
  left join sportmap.activity_group_selections s on s.game_id=g.id and s.player_id=p.player_id
  where p.player_id=auth.uid() and p.status in ('pending','confirmed','offered','waitlisted','needs_reconfirmation')
    and g.status='open' and g.starts_at>now() and v.is_public and public.sportmap_account_access()
    and (sportmap.session_activity_groups(g) is not null or p.status='needs_reconfirmation' and sportmap.is_activity_session(g))
    and sportmap.guest_seats_enabled(g)
    and not sportmap.group_blocked(auth.uid(),g.host_user_id)
$$;

create function public.sportmap_activity_group_status(target_game text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('status',p.status,'selected',own.group_id,'groups',(
    select coalesce(jsonb_agg(jsonb_build_object('id',option->>'id','available',
      sportmap.activity_group_has_room(g,(option->>'id')::uuid,auth.uid())) order by ordinal),'[]'::jsonb)
    from jsonb_array_elements(sportmap.session_activity_groups(g)) with ordinality c(option,ordinal)
  ))
  from sportmap.games g join sportmap.venues v on v.id=g.venue_id
  left join sportmap.participations p on p.game_id=g.id and p.player_id=auth.uid()
  left join sportmap.activity_group_selections own on own.game_id=g.id and own.player_id=auth.uid()
  where g.id=target_game and g.status='open' and g.starts_at>now() and v.is_public and g.host_user_id<>auth.uid()
    and sportmap.is_activity_session(g) and public.sportmap_account_access()
    and sportmap.guest_seats_enabled(g) and not sportmap.group_blocked(auth.uid(),g.host_user_id)
$$;

create or replace function public.sportmap_change_game_pair(target_game_id text,expected_revision integer,operation text,target_id uuid)
returns text language sql security definer set search_path='' as $$
  select case when operation='invite' and public.sportmap_account_access() and exists(
    select from sportmap.games g join sportmap.venues v on v.id=g.venue_id and v.is_public
    where g.id=target_game_id and (g.brief#>>'{billiards,program}'='duel' or sportmap.session_activity_groups(g) is not null)
      and not sportmap.group_blocked(auth.uid(),g.host_user_id))
    then 'unavailable' else sportmap.change_game_pair_without_billiards(target_game_id,expected_revision,operation,target_id) end
$$;

revoke all on function sportmap.session_activity_groups(sportmap.games),sportmap.is_activity_session(sportmap.games),
  sportmap.activity_group_has_room(sportmap.games,uuid,uuid),
  sportmap.activity_player_group_available(sportmap.games,uuid),sportmap.activity_group_choice_pending(text,integer),
  sportmap.assert_activity_group_capacity(),public.sportmap_set_activity_group(text,integer,uuid,text),
  public.sportmap_my_activity_groups(),public.sportmap_activity_group_status(text)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_set_activity_group(text,integer,uuid,text),
  public.sportmap_my_activity_groups(),public.sportmap_activity_group_status(text) to authenticated;

alter function public.sportmap_claim_guest_seat(text,uuid) set schema sportmap;
alter function sportmap.sportmap_claim_guest_seat(text,uuid) rename to claim_guest_without_group;

create function public.sportmap_claim_activity_guest_seat(target_game text,link_token uuid,chosen_group uuid)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  guest sportmap.game_guest_seats%rowtype;
  result text;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if link_token is null then return 'invalid'; end if;
  select * into g from sportmap.games x where x.id=target_game and sportmap.session_activity_groups(x) is not null
    and x.status='open' and x.host_user_id<>actor and x.starts_at>clock_timestamp() for update;
  if not found then return sportmap.claim_guest_without_group(target_game,link_token); end if;
  if not sportmap.guest_seats_enabled(g) or sportmap.group_blocked(actor,g.host_user_id) then return 'unavailable'; end if;
  select * into guest from sportmap.game_guest_seats s
    where s.game_id=g.id and s.token_digest=sha256(convert_to(link_token::text,'UTF8'));
  if not found or guest.state<>'held' or guest.link_revision is distinct from g.schedule_revision
    or guest.link_expires_at<=clock_timestamp() then return sportmap.claim_guest_without_group(target_game,link_token);
  end if;
  if chosen_group is null then return 'activity_group_required'; end if;
  if not sportmap.activity_group_has_room(g,chosen_group,actor) then return 'activity_group_full'; end if;
  begin
    insert into sportmap.activity_group_selections as s(game_id,player_id,group_id,revision)
      values(g.id,actor,chosen_group,g.schedule_revision)
      on conflict(game_id,player_id) do update set group_id=excluded.group_id,revision=excluded.revision,chosen_at=clock_timestamp()
      where (s.group_id,s.revision) is distinct from (excluded.group_id,excluded.revision);
    result:=sportmap.claim_guest_without_group(target_game,link_token);
    if result is distinct from 'linked' then raise sqlstate 'SM533'; end if;
    return result;
  exception when sqlstate 'SM533' then return result;
  end;
end
$$;

create function public.sportmap_claim_guest_seat(target_game text,link_token uuid)
returns text language sql security definer set search_path='' as $$
  select public.sportmap_claim_activity_guest_seat(target_game,link_token,null)
$$;

create function public.sportmap_host_activity_groups()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('gameId',g.id,'playerId',p.player_id,'label',choice->>'label')),'[]'::jsonb)
  from sportmap.games g join sportmap.activity_group_selections s on s.game_id=g.id and s.revision=g.schedule_revision
  join sportmap.participations p on p.game_id=s.game_id and p.player_id=s.player_id
  cross join lateral jsonb_array_elements(sportmap.session_activity_groups(g)) choice
  where g.host_user_id=auth.uid() and public.sportmap_account_access() and g.status='open' and g.starts_at>now()
    and p.status in ('pending','confirmed','offered','waitlisted')
    and not sportmap.group_blocked(auth.uid(),p.player_id) and (choice->>'id')::uuid=s.group_id
$$;

revoke all on function sportmap.claim_guest_without_group(text,uuid),
  public.sportmap_claim_activity_guest_seat(text,uuid,uuid),public.sportmap_claim_guest_seat(text,uuid),
  public.sportmap_host_activity_groups() from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_claim_activity_guest_seat(text,uuid,uuid),
  public.sportmap_claim_guest_seat(text,uuid),public.sportmap_host_activity_groups() to authenticated;

create or replace function sportmap.advance_waitlist(target_game_id text)
returns void language plpgsql set search_path = '' as $$
declare
  game sportmap.games%rowtype;
  next_player uuid;
  next_pair sportmap.game_pair_requests%rowtype;
  tick timestamptz;
begin
  select * into game from sportmap.games where id = target_game_id for update;
  if not found then return; end if;
  tick := clock_timestamp();

  update sportmap.participations set status = 'expired', offer_expires_at = null
  where game_id = target_game_id and status in ('offered','needs_reconfirmation')
    and (offer_expires_at <= tick or game.status = 'cancelled');
  update sportmap.game_pair_requests r set status='expired'
  where r.game_id=game.id and r.status in ('queued','offered')
    and (r.expires_at<=tick or r.revision<>game.schedule_revision or game.status<>'open'
      or game.starts_at<=tick or game.host_user_id is null or sportmap.pair_game_enabled(game) is not true
      or sportmap.waitlist_enabled(game.venue_id) is not true or not sportmap.pair_waitlist_eligible(r));

  select open_slots into game.open_slots from sportmap.games where id=target_game_id;
  if game.status <> 'open' or game.starts_at <= tick or game.open_slots = 0
    or sportmap.waitlist_enabled(game.venue_id) is not true
    or exists (select from sportmap.participations p where p.game_id = game.id and p.status = 'offered')
    or exists (select from sportmap.game_pair_requests r where r.game_id=game.id and r.status='offered')
  then return; end if;

  select p.player_id into next_player
  from sportmap.participations p
  where p.game_id = game.id and p.status = 'waitlisted'
    and sportmap.activity_player_group_available(game,p.player_id)
    and (game.goalkeeper_slots is null or sportmap.position_open(game.id,p.recruitment_position,
      case p.recruitment_position when 'goalkeeper' then game.goalkeeper_slots when 'outfield' then game.outfield_slots end) > 0)
  order by p.requested_at,p.player_id limit 1 for update skip locked;
  if found then
    update sportmap.participations
    set status = 'offered', offer_expires_at = least(game.starts_at,tick + interval '15 minutes')
    where game_id = game.id and player_id = next_player;
    update sportmap.games set open_slots = open_slots - 1 where id = game.id;
    return;
  end if;
  if game.open_slots < 2 or sportmap.pair_game_enabled(game) is not true then return; end if;

  select r.* into next_pair from sportmap.game_pair_requests r
  where r.game_id=game.id and r.status='queued' and sportmap.pair_waitlist_eligible(r)
  order by r.queued_at,r.id limit 1 for update;
  if not found then return; end if;

  update sportmap.game_pair_requests
  set status='offered',expires_at=least(game.starts_at,tick+interval '15 minutes')
  where id=next_pair.id;
  update sportmap.games set open_slots=open_slots-2 where id=game.id;
  if sportmap.inbox_enabled(game.venue_id) then
    insert into sportmap.game_events(game_id,player_id,kind,schedule_revision)
    values (game.id,next_pair.inviter_id,'WaitlistOffered',game.schedule_revision),
      (game.id,next_pair.partner_id,'WaitlistOffered',game.schedule_revision);
  end if;
end $$;

create or replace function sportmap.sweep_waitlists()
returns void language plpgsql set search_path = '' as $$
declare target text;
begin
  for target in
    select g.id from sportmap.games g
    where exists (
      select from sportmap.participations p where p.game_id = g.id and p.status in ('offered','needs_reconfirmation')
        and (p.offer_expires_at <= now() or g.status = 'cancelled')
    ) or (
      g.status = 'open' and g.starts_at > now() and g.open_slots > 0
      and sportmap.waitlist_enabled(g.venue_id) is true
      and exists (
        select from sportmap.participations p where p.game_id = g.id and p.status = 'waitlisted'
          and sportmap.activity_player_group_available(g,p.player_id)
          and (g.goalkeeper_slots is null or sportmap.position_open(g.id,p.recruitment_position,
            case p.recruitment_position when 'goalkeeper' then g.goalkeeper_slots when 'outfield' then g.outfield_slots end) > 0)
      )
      and not exists (select from sportmap.participations p where p.game_id = g.id and p.status = 'offered')
      and not exists (select from sportmap.game_pair_requests r where r.game_id=g.id and r.status='offered')
    ) or exists (
      select from sportmap.game_pair_requests r where r.game_id=g.id and r.status in ('queued','offered')
        and (r.expires_at<=now() or r.revision<>g.schedule_revision or g.status<>'open' or g.starts_at<=now()
          or g.host_user_id is null or sportmap.pair_game_enabled(g) is not true
          or sportmap.waitlist_enabled(g.venue_id) is not true or not sportmap.pair_waitlist_eligible(r))
    ) or (
      g.status='open' and g.starts_at>now() and g.open_slots>=2 and g.host_user_id is not null
      and sportmap.pair_game_enabled(g) and sportmap.waitlist_enabled(g.venue_id)
      and exists (select from sportmap.game_pair_requests r where r.game_id=g.id and r.status='queued')
      and not exists (select from sportmap.game_pair_requests r where r.game_id=g.id and r.status='offered')
      and not exists (select from sportmap.participations p where p.game_id=g.id and p.status='offered')
    )
    order by g.starts_at,g.id limit 100 for update of g skip locked
  loop
    perform sportmap.advance_waitlist(target);
  end loop;
end $$;

create or replace function public.sportmap_decide_slot(
  target_game_id text, target_player_id uuid, approve boolean, expected_revision integer default 0
) returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  entry sportmap.participations%rowtype;
  open_count integer;
  result text;
begin
  if not public.sportmap_account_access() or approve is null then return 'forbidden'; end if;
  select * into game from sportmap.games where id = target_game_id for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  if expected_revision is distinct from game.schedule_revision then return 'stale'; end if;

  select * into entry from sportmap.participations where game_id = game.id and player_id = target_player_id for update;
  if not found then return 'unavailable'; end if;
  if entry.status <> 'pending' then return entry.status; end if;
  if game.status <> 'open' or game.starts_at <= now()
    or not exists (select from sportmap.venues where id = game.venue_id and is_public)
  then return 'unavailable'; end if;

  if approve then
    if sportmap.session_activity_groups(game) is not null and (
      sportmap.group_blocked(actor,target_player_id)
      or exists(select from sportmap.account_restrictions r where r.user_id=target_player_id)
    ) then return 'unavailable'; end if;
    perform sportmap.advance_waitlist(game.id);
    if not sportmap.activity_player_group_available(game,target_player_id) then return 'activity_group_full'; end if;
    select open_slots into open_count from sportmap.games where id = game.id;
    if open_count <= 0 or (game.goalkeeper_slots is not null and coalesce(
      sportmap.position_open(game.id,entry.recruitment_position,
        case entry.recruitment_position when 'goalkeeper' then game.goalkeeper_slots when 'outfield' then game.outfield_slots end),0) <= 0)
      or (sportmap.waitlist_enabled(game.venue_id) is true and exists (
        select from sportmap.participations p where p.game_id = game.id and p.status = 'waitlisted'
          and sportmap.activity_player_group_available(game,p.player_id)
          and p.recruitment_position is not distinct from entry.recruitment_position
      ))
    then return 'full'; end if;
    update sportmap.games set open_slots = open_slots - 1 where id = game.id;
  end if;
  update sportmap.participations set status = case when approve then 'confirmed' else 'rejected' end
  where game_id = game.id and player_id = target_player_id returning status into result;
  return result;
end $$;
notify pgrst,'reload schema';
