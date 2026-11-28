create table sportmap.football_side_offers (
  id uuid primary key,
  game_id text not null references sportmap.games on delete cascade,
  sender_id uuid references auth.users on delete set null,
  recipient_id uuid references auth.users on delete set null,
  seat_key text not null check(seat_key ~ '^[a-f0-9]{64}$'),
  revision integer not null check(revision>=0),
  offered_version integer not null check(offered_version>0),
  from_side text not null check(from_side in ('a','b','reserve')),
  to_side text not null check(to_side in ('a','b','reserve')),
  state text not null check(state in ('pending','accepted','declined','withdrawn')),
  offered_at timestamptz not null,
  expires_at timestamptz not null check(expires_at>offered_at),
  answered_at timestamptz,
  check(sender_id<>recipient_id and from_side<>to_side),
  check((state='pending')=(answered_at is null))
);
create unique index football_side_offer_pending on sportmap.football_side_offers(game_id,seat_key) where state='pending';
alter table sportmap.football_side_offers enable row level security;
revoke all on sportmap.football_side_offers from public,anon,authenticated,sportmap_discovery_reader;

alter table sportmap.user_notifications drop constraint user_notifications_kind_check;
alter table sportmap.user_notifications add constraint user_notifications_kind_check
  check(kind in ('reminder','direct_message','game_message','intent_converted','attendance','report_reviewed',
    'team_invite','team_match','pickleball_pair_released','activity_left_early','cycling_review_requested','cycling_review_decided',
    'session_expense_changed','session_expense_disputed','group_schedule_changed','group_occurrence_published',
    'group_ownership_offered','group_ownership_accepted','group_ownership_closed','group_owner_deleted',
    'game_ownership_offered','game_ownership_changed','game_ownership_closed','attendance_case_resolved',
    'football_side_offered','football_side_accepted','football_side_declined','football_side_withdrawn'));

create function sportmap.football_side_member(host_id uuid,member_id uuid)
returns boolean language sql stable set search_path='' as $$
  select member_id is not null and member_id<>host_id and not sportmap.group_blocked(host_id,member_id)
    and not exists(select from sportmap.account_restrictions r where r.user_id in(host_id,member_id))
$$;

create function sportmap.football_lineup_fits(assignments jsonb,side_size integer,concurrent_limit integer)
returns boolean language sql immutable set search_path='' as $$
  select greatest(a,b)<=side_size and a+b<=concurrent_limit
  from (select count(*) filter(where value='a') a,count(*) filter(where value='b') b
    from jsonb_each_text(assignments)) players
$$;

create or replace function public.sportmap_football_lineup(target_game text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  game sportmap.games%rowtype;
  limits record;
  roster sportmap.football_lineups%rowtype;
  can_edit boolean;
  assignments jsonb;
  seats jsonb;
  move_keys jsonb;
  moves jsonb;
begin
  if not public.sportmap_account_access() then return null; end if;
  select * into game from sportmap.games where id=target_game;
  if not found or not sportmap.can_read_football_lineup(game,actor) then return null; end if;
  select * into limits from sportmap.football_lineup_limits(game);
  if not found then return null; end if;
  can_edit:=actor=game.host_user_id;
  select * into roster from sportmap.football_lineups l where l.game_id=game.id;
  assignments:=case when roster.schedule_revision=game.schedule_revision then roster.assignments else '{}'::jsonb end;

  select coalesce(jsonb_agg(jsonb_build_object('key',s.seat_key,'player',
    case
      when s.user_id=game.host_user_id then 'Chủ buổi'
      when s.user_id is null then case when can_edit then s.guest_alias else 'Khách' end
      else coalesce(nullif(p.display_name,''),'Người chơi '||s.seat_number)
    end,
    'position',s.recruitment_role,'side',assignments->>s.seat_key,'self',s.user_id is not null and s.user_id=actor
  ) order by s.seat_number),'[]'::jsonb),
  coalesce(jsonb_agg(s.seat_key order by s.seat_number) filter(where can_edit and assignments ? s.seat_key
    and sportmap.football_side_member(game.host_user_id,s.user_id)),'[]'::jsonb)
  into seats,move_keys
  from (
    select x.*,row_number() over(order by x.seat_order,x.seat_key) seat_number
    from sportmap.football_lineup_seats(game) x
  ) s
  left join sportmap.player_profiles p on p.user_id=s.user_id and
    (p.user_id=actor or sportmap.aa_public_recipient(actor,p.id)=p.user_id)
  where (can_edit or assignments ? s.seat_key) and not sportmap.group_blocked(actor,s.user_id);

  select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'seatKey',o.seat_key,'incoming',o.recipient_id=actor,
    'from',o.from_side,'to',o.to_side) order by o.offered_at,o.id),'[]'::jsonb) into moves
  from sportmap.football_side_offers o
  where o.game_id=game.id and o.state='pending' and o.expires_at>now() and o.revision=game.schedule_revision
    and o.sender_id=game.host_user_id and actor in(o.sender_id,o.recipient_id) and assignments->>o.seat_key=o.from_side
    and sportmap.football_side_member(game.host_user_id,o.recipient_id)
    and exists(select from sportmap.football_lineup_seats(game) s where s.seat_key=o.seat_key and s.user_id=o.recipient_id);

  return jsonb_build_object('title',game.title_vi,'canEdit',can_edit,'version',coalesce(roster.version,0),
    'revision',game.schedule_revision,'sideSize',limits.side_size,'simultaneous',limits.concurrent_limit,'seats',seats,
    'moveKeys',move_keys,'moves',moves);
end
$$;

create or replace function public.sportmap_save_football_lineup(
  target_game text,expected_revision integer,expected_version integer,request_id uuid,assignments jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  game sportmap.games%rowtype;
  limits record;
  roster sportmap.football_lineups%rowtype;
  previous sportmap.session_write_receipts%rowtype;
  fingerprint bytea;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if request_id is null or jsonb_typeof(assignments) is distinct from 'object'
    or octet_length(assignments::text)>10000 then return 'invalid'; end if;
  fingerprint:=sha256(convert_to(jsonb_build_array('football_lineup',target_game,expected_revision,expected_version,assignments)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select * into game from sportmap.games where id=target_game for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  select * into limits from sportmap.football_lineup_limits(game);
  if not found or not sportmap.guest_seats_enabled(game) then return 'unavailable'; end if;
  select * into previous from sportmap.session_write_receipts r
    where r.actor_id=actor and r.request_id=sportmap_save_football_lineup.request_id;
  if found then return case when previous.fingerprint=fingerprint then 'saved' else 'invalid' end; end if;
  if game.status not in ('open','closed') or game.starts_at<=clock_timestamp() then return 'unavailable'; end if;
  select * into roster from sportmap.football_lineups l where l.game_id=game.id;
  if game.schedule_revision is distinct from expected_revision or coalesce(roster.version,0) is distinct from expected_version
    then return 'stale'; end if;

  if exists(select from jsonb_each_text(assignments) a
    left join sportmap.football_lineup_seats(game) s on s.seat_key=a.key and not sportmap.group_blocked(actor,s.user_id)
    where s.seat_key is null or a.value is null or a.value not in ('a','b','reserve'))
    or not sportmap.football_lineup_fits(assignments,limits.side_size,limits.concurrent_limit) then return 'invalid'; end if;
  if roster.schedule_revision=game.schedule_revision and exists(select from sportmap.football_lineup_seats(game) s
      where roster.assignments ? s.seat_key and sportmap.football_side_member(actor,s.user_id)
        and (roster.assignments->>s.seat_key) is distinct from (assignments->>s.seat_key)) then return 'consent'; end if;

  insert into sportmap.football_lineups as l values(game.id,game.schedule_revision,expected_version+1,assignments)
  on conflict (game_id) do update set schedule_revision=excluded.schedule_revision,version=excluded.version,assignments=excluded.assignments;
  insert into sportmap.session_write_receipts values(actor,request_id,fingerprint,'corrected');
  return 'saved';
end
$$;

create function public.sportmap_manage_football_side(target_game text,expected_revision integer,offer_key uuid,
  operation text,expected_version integer default null,member_seat text default null,new_side text default null)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  game sportmap.games%rowtype;
  limits record;
  roster sportmap.football_lineups%rowtype;
  offer sportmap.football_side_offers%rowtype;
  member uuid;
  source_side text;
  picks jsonb;
  tick timestamptz;
  result text;
  recipient uuid;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if offer_key is null or expected_revision is null or operation is null or operation not in ('offer','accept','decline','withdraw')
    or (operation='offer' and (new_side is null or new_side not in ('a','b','reserve') or expected_version is null
      or member_seat is null or member_seat !~ '^[a-f0-9]{64}$'))
    or (operation<>'offer' and (expected_version is not null or member_seat is not null or new_side is not null))
    then return 'invalid'; end if;
  if operation='offer' then perform pg_advisory_xact_lock(hashtextextended('sportmap:football-side:'||offer_key,0)); end if;
  select * into game from sportmap.games where id=target_game for update;
  if not found then return 'forbidden'; end if;
  select * into offer from sportmap.football_side_offers o where o.id=offer_key;
  tick:=clock_timestamp();

  if operation='offer' then
    if game.host_user_id is distinct from actor then return 'forbidden'; end if;
    if offer.id is not null then
      return case when offer.sender_id=actor and offer.game_id=game.id and offer.seat_key=member_seat and offer.to_side=new_side
        and offer.revision=expected_revision and offer.offered_version=expected_version then 'offered' else 'invalid' end;
    end if;
  else
    if offer.game_id is distinct from game.id or offer.revision is distinct from expected_revision
      or (operation='withdraw' and (game.host_user_id is distinct from actor or offer.sender_id is distinct from actor))
      or (operation<>'withdraw' and offer.recipient_id is distinct from actor) then return 'forbidden'; end if;
    result:=case operation when 'accept' then 'accepted' when 'decline' then 'declined' else 'withdrawn' end;
    if offer.state=result then return result; end if;
    if offer.state<>'pending' then return 'stale'; end if;
  end if;

  if game.schedule_revision<>expected_revision then return 'stale'; end if;
  if game.status not in ('open','closed') or game.starts_at<=tick or not sportmap.guest_seats_enabled(game) then return 'unavailable'; end if;
  select * into limits from sportmap.football_lineup_limits(game);
  if not found then return 'unavailable'; end if;
  select * into roster from sportmap.football_lineups l where l.game_id=game.id;
  if not found or roster.schedule_revision<>expected_revision then return 'stale'; end if;

  if operation='offer' then
    if roster.version<>expected_version then return 'stale'; end if;
    source_side:=roster.assignments->>member_seat;
    if source_side is null or source_side=new_side then return 'invalid'; end if;
    select s.user_id into member from sportmap.football_lineup_seats(game) s where s.seat_key=member_seat
      and sportmap.football_side_member(actor,s.user_id);
    if not found then return 'unavailable'; end if;
  else
    if offer.sender_id is distinct from game.host_user_id or offer.expires_at<=tick
      or (roster.assignments->>offer.seat_key) is distinct from offer.from_side
      or not sportmap.football_side_member(game.host_user_id,offer.recipient_id)
      or not exists(select from sportmap.football_lineup_seats(game) s
        where s.seat_key=offer.seat_key and s.user_id=offer.recipient_id) then return 'stale'; end if;
    member:=offer.recipient_id;
    member_seat:=offer.seat_key;
    new_side:=offer.to_side;
  end if;

  if operation in ('offer','accept') then
    -- Withdrawn/rejoined players and transferred offline guests no longer own
    -- their old roster key. Recalculate with live seats before testing limits.
    select jsonb_object_agg(s.seat_key,case when s.seat_key=member_seat then new_side else roster.assignments->>s.seat_key end)
    into picks from sportmap.football_lineup_seats(game) s where roster.assignments ? s.seat_key;
    if not sportmap.football_lineup_fits(picks,limits.side_size,limits.concurrent_limit) then return 'full'; end if;
  end if;

  if operation='offer' then
    if exists(select from sportmap.football_side_offers o where o.game_id=game.id and o.seat_key=member_seat
      and o.state='pending' and o.recipient_id=member and o.revision=expected_revision
      and o.sender_id=actor and o.from_side=source_side and o.to_side=new_side and o.expires_at>tick) then return 'offered'; end if;
    update sportmap.football_side_offers set state='withdrawn',answered_at=tick
    where game_id=game.id and seat_key=member_seat and state='pending';
    insert into sportmap.football_side_offers values(offer_key,game.id,actor,member,member_seat,expected_revision,
      expected_version,source_side,new_side,'pending',tick,game.starts_at,null);
    result:='offered';
    recipient:=member;
  else
    update sportmap.football_side_offers set state=result,answered_at=tick where id=offer_key;
    if operation='accept' then
      update sportmap.football_lineups set assignments=picks,version=roster.version+1 where game_id=game.id;
    end if;
    recipient:=case when operation='withdraw' then member else game.host_user_id end;
  end if;
  insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
  values(recipient,'football_side_'||result,'/games/'||game.id||'/lineup','football-side:'||offer_key||':'||result)
  on conflict do nothing;
  return result;
end
$$;

revoke all on function sportmap.football_side_member(uuid,uuid),sportmap.football_lineup_fits(jsonb,integer,integer),
  public.sportmap_manage_football_side(text,integer,uuid,text,integer,text,text) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_manage_football_side(text,integer,uuid,text,integer,text,text) to authenticated;
notify pgrst,'reload schema';
