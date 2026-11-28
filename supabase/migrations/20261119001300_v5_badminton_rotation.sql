-- The live court queue references the same confirmed roster as admission. It
-- never writes participations, accounts, attendance reputation or open slots.
alter function sportmap.football_lineup_seats(sportmap.games) rename to active_session_seats;
create function sportmap.football_lineup_seats(g sportmap.games)
returns table(seat_key text,user_id uuid,guest_alias text,recruitment_role text,seat_order timestamptz)
language sql stable set search_path='' as $$
  select * from sportmap.active_session_seats(g)
$$;

create table sportmap.badminton_rotation (
  game_id text primary key references sportmap.games on delete cascade,
  revision integer not null check (revision>=0),
  version integer not null check (version>0),
  present jsonb not null default '{}' check (jsonb_typeof(present)='object'),
  running jsonb check (running is null or jsonb_typeof(running)='object')
);
create table sportmap.badminton_played_rounds (
  game_id text not null references sportmap.games on delete cascade,
  round_number integer not null check (round_number>0),
  revision integer not null,
  assignments jsonb not null check (jsonb_typeof(assignments)='object'),
  closed_at timestamptz not null default clock_timestamp(),
  primary key(game_id,round_number)
);
alter table sportmap.badminton_rotation enable row level security;
alter table sportmap.badminton_played_rounds enable row level security;
revoke all on sportmap.badminton_rotation,sportmap.badminton_played_rounds from public,anon,authenticated,sportmap_discovery_reader;

create function sportmap.can_read_badminton_rotation(g sportmap.games, actor uuid)
returns boolean language sql stable set search_path='' as $$
  select actor is not null and g.host_user_id is not null
    and g.sport_id='badminton' and g.brief ? 'badminton' and sportmap.guest_seats_enabled(g)
    and g.status in ('open','closed')
    and (actor=g.host_user_id or (not sportmap.group_blocked(actor,g.host_user_id)
      and exists(select from sportmap.participations p where p.game_id=g.id and p.player_id=actor and p.status='confirmed')))
$$;

create function sportmap.badminton_pair_seats(g sportmap.games)
returns table(pair_id uuid,first_seat text,second_seat text)
language sql stable set search_path='' as $$
  with seats as materialized (select * from sportmap.active_session_seats(g))
  select pair.id,first.seat_key,second.seat_key
  from sportmap.game_pair_requests pair
  join seats first on first.user_id=pair.inviter_id join seats second on second.user_id=pair.partner_id
  join sportmap.player_invites connection on connection.id=pair.connection_id and connection.status='accepted'
  where pair.game_id=g.id and pair.status='approved'
$$;

create function sportmap.badminton_rotation_can_run(g sportmap.games)
returns boolean language sql stable set search_path='' as $$
  select g.starts_at<=now()+interval '2 hours'
    and g.starts_at+make_interval(mins=>coalesce((g.brief->>'duration')::integer,120))+interval '2 hours' > now()
$$;

create function public.sportmap_badminton_rotation_access(target_game text)
returns boolean language sql stable security definer set search_path='' as $$
  select public.sportmap_account_access() and exists(
    select from sportmap.games g where g.id=target_game and sportmap.can_read_badminton_rotation(g,auth.uid()))
$$;

create function public.sportmap_badminton_rotation(target_game text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  game sportmap.games%rowtype;
  sheet sportmap.badminton_rotation%rowtype;
  plan jsonb;
  present jsonb;
  running jsonb;
  people jsonb;
  can_edit boolean;
  can_run boolean;
begin
  if not public.sportmap_account_access() then return null; end if;
  select * into game from sportmap.games g where g.id=target_game;
  if not found or not sportmap.can_read_badminton_rotation(game,actor) then return null; end if;
  select * into sheet from sportmap.badminton_rotation r where r.game_id=game.id;
  plan:=game.brief->'badminton';
  can_edit:=actor=game.host_user_id;
  can_run:=can_edit and sportmap.badminton_rotation_can_run(game);
  present:=case when sheet.revision=game.schedule_revision then sheet.present else '{}'::jsonb end;
  running:=case when sheet.revision=game.schedule_revision then sheet.running end;
  select coalesce(jsonb_agg(jsonb_build_object(
    'key',s.seat_key,
    'label',case when s.user_id=actor then 'Bạn' when s.user_id=game.host_user_id then 'Chủ buổi'
      when s.user_id is null then case when can_edit then s.guest_alias else 'Khách '||s.number end
      else coalesce(nullif(p.display_name,''),'Người chơi '||s.number) end,
    'status',coalesce(present->>s.seat_key,'absent'),
    'pick',running->s.seat_key,
    'played',(select count(*)::integer from sportmap.badminton_played_rounds r where r.game_id=game.id and r.assignments ? s.seat_key),
    'pairedWith',case when can_edit and plan->>'mode'='fixed' then
      (select case when pair.first_seat=s.seat_key then pair.second_seat else pair.first_seat end
       from sportmap.badminton_pair_seats(game) pair where s.seat_key in (pair.first_seat,pair.second_seat) limit 1) end
  ) order by s.number),'[]'::jsonb) into people
  from (select a.*,row_number() over(order by a.seat_order,a.seat_key) number from sportmap.active_session_seats(game) a) s
  left join sportmap.player_profiles p on p.user_id=s.user_id and (p.user_id=actor or sportmap.aa_public_recipient(actor,p.id)=p.user_id)
  where (can_edit or present ? s.seat_key or s.user_id=actor) and not sportmap.group_blocked(actor,s.user_id);
  return jsonb_build_object('title',game.title_vi,'revision',game.schedule_revision,'version',coalesce(sheet.version,0),
    'canEdit',can_edit,'canRun',can_run,'running',running is not null,'mode',plan->>'mode','courts',plan->'courts',
    'simultaneous',(select c.simultaneous from sportmap.session_capacity c where c.game_id=game.id),
    'rounds',(select count(*)::integer from sportmap.badminton_played_rounds r where r.game_id=game.id),
    'people',people);
end
$$;

create function public.sportmap_update_badminton_rotation(
  target_game text, expected_revision integer, expected_version integer, request_id uuid, operation text,
  seat_key text, presence text, assignments jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  game sportmap.games%rowtype;
  sheet sportmap.badminton_rotation%rowtype;
  previous sportmap.session_write_receipts%rowtype;
  plan jsonb;
  chosen_count integer;
  court_count integer;
  players_per_side integer;
  fingerprint bytea;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if request_id is null or expected_version is null or operation is null or operation not in ('presence','start','finish','discard')
    or (operation<>'presence' and (seat_key is not null or presence is not null))
    or (operation<>'start' and assignments is not null)
    or coalesce(octet_length(assignments::text),0)>8000 then return 'invalid'; end if;
  fingerprint:=sha256(convert_to(jsonb_build_array('badminton-rotation',target_game,expected_revision,expected_version,operation,seat_key,presence,assignments)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select * into game from sportmap.games g where g.id=target_game for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  if not sportmap.can_read_badminton_rotation(game,actor) then return 'unavailable'; end if;
  select * into previous from sportmap.session_write_receipts r where r.actor_id=actor and r.request_id=sportmap_update_badminton_rotation.request_id;
  if found then return case when previous.fingerprint=fingerprint then 'saved' else 'invalid' end; end if;
  if game.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  if not sportmap.badminton_rotation_can_run(game) then return 'unavailable'; end if;
  select * into sheet from sportmap.badminton_rotation where game_id=game.id;
  if coalesce(sheet.version,0)<>expected_version then return 'stale'; end if;
  if sheet.revision is distinct from game.schedule_revision then
    sheet.present:='{}'::jsonb;
    sheet.running:=null;
  end if;
  plan:=game.brief->'badminton';

  if operation='presence' then
    if presence is null or presence not in ('absent','ready','rest')
      or not exists(select from sportmap.active_session_seats(game) s where s.seat_key=sportmap_update_badminton_rotation.seat_key
        and not sportmap.group_blocked(actor,s.user_id)) then return 'invalid'; end if;
    if sheet.running ? seat_key then return 'playing'; end if;
    sheet.present:=case when presence='absent' then sheet.present-seat_key else jsonb_set(sheet.present,array[seat_key],to_jsonb(presence)) end;
  elsif operation='start' then
    if sheet.running is not null then return 'playing'; end if;
    if jsonb_typeof(assignments) is distinct from 'object' then return 'invalid'; end if;
    select count(*) into chosen_count from jsonb_each(assignments);
    if chosen_count=0 or chosen_count>(select c.simultaneous from sportmap.session_capacity c where c.game_id=game.id) then return 'invalid'; end if;
    if exists(select from jsonb_each(assignments) a
      left join sportmap.active_session_seats(game) s on s.seat_key=a.key and not sportmap.group_blocked(actor,s.user_id)
      where s.seat_key is null or sheet.present->>a.key is distinct from 'ready'
        or jsonb_typeof(a.value) is distinct from 'object'
        or jsonb_typeof(a.value->'court') is distinct from 'number'
        or a.value->>'side' is null or a.value->>'side' not in ('a','b'))
    then return 'invalid'; end if;
    if exists(select from jsonb_each(assignments) a where a.value-array['court','side']<>'{}'
      or (a.value->>'court')::numeric not between 1 and jsonb_array_length(plan->'courts')
      or (a.value->>'court')::numeric<>trunc((a.value->>'court')::numeric)) then return 'invalid'; end if;
    players_per_side:=case when plan->>'mode'='singles' then 1 else 2 end;
    if exists(select from jsonb_each(assignments) a group by (a.value->>'court')::numeric
      having count(*) filter(where a.value->>'side'='a')<>players_per_side
        or count(*) filter(where a.value->>'side'='b')<>players_per_side)
    then return 'invalid'; end if;
    if plan->>'mode'='fixed' and exists(select from sportmap.badminton_pair_seats(game) p
      where assignments->p.first_seat is distinct from assignments->p.second_seat)
    then return 'pairs'; end if;
    sheet.running:=assignments;
  elsif sheet.running is null then
    return 'unavailable';
  else
    if operation='finish' then
      select count(*)+1 into court_count from sportmap.badminton_played_rounds r where r.game_id=game.id;
      insert into sportmap.badminton_played_rounds(game_id,round_number,revision,assignments)
      values(game.id,court_count,game.schedule_revision,sheet.running);
    end if;
    sheet.running:=null;
  end if;
  insert into sportmap.badminton_rotation as r values(game.id,game.schedule_revision,expected_version+1,sheet.present,sheet.running)
  on conflict (game_id) do update set revision=excluded.revision,version=excluded.version,present=excluded.present,running=excluded.running;
  insert into sportmap.session_write_receipts values(actor,request_id,fingerprint,'corrected');
  return 'saved';
end
$$;

revoke all on function sportmap.football_lineup_seats(sportmap.games),sportmap.can_read_badminton_rotation(sportmap.games,uuid),
  sportmap.badminton_pair_seats(sportmap.games),sportmap.badminton_rotation_can_run(sportmap.games),
  public.sportmap_badminton_rotation_access(text),public.sportmap_badminton_rotation(text),
  public.sportmap_update_badminton_rotation(text,integer,integer,uuid,text,text,text,jsonb)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_badminton_rotation_access(text),public.sportmap_badminton_rotation(text),
  public.sportmap_update_badminton_rotation(text,integer,integer,uuid,text,text,text,jsonb) to authenticated;
notify pgrst,'reload schema';
