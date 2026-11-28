-- A skill group organizes confirmed players at the venue. It changes
-- suggestions for the next round and has no effect on admission.
create function sportmap.empty_court_grouping() returns jsonb
language sql immutable set search_path='' as $$
  select '{"groups":{},"courts":{},"seats":{}}'::jsonb
$$;
alter table sportmap.session_court_rotations add column grouping jsonb not null default sportmap.empty_court_grouping();

create function sportmap.court_groups_supported(game sportmap.games,plan jsonb) returns boolean
language sql immutable set search_path='' as $$
  select game.sport_id in ('badminton','pickleball') and jsonb_array_length(plan->'courts')>1
$$;

create function sportmap.valid_court_grouping(game sportmap.games,plan jsonb,actor uuid,config jsonb)
returns boolean language plpgsql stable set search_path='' as $$
declare
  groups jsonb:=config->'groups';
  courts jsonb:=config->'courts';
  seats jsonb:=config->'seats';
  group_id_pattern constant text:='^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$';
begin
  if jsonb_typeof(config) is distinct from 'object' or config-array['groups','courts','seats']<>'{}'
    or jsonb_typeof(groups) is distinct from 'object'
    or jsonb_typeof(courts) is distinct from 'object'
    or jsonb_typeof(seats) is distinct from 'object' then return false; end if;
  if exists(select from jsonb_each(groups) g
    where g.key !~ group_id_pattern or not sportmap.valid_outdoor_text(g.value,32,2))
    or exists(select from jsonb_each_text(groups) g group by lower(g.value) having count(*)>1)
    or exists(select from jsonb_each(groups) g where not exists(select from jsonb_each_text(courts) c where c.value=g.key))
    then return false; end if;
  if exists(select from jsonb_each(courts) c
    where case when c.key ~ '^(?:[1-9]|1[0-6])$' then c.key::integer>jsonb_array_length(plan->'courts') else true end
      or jsonb_typeof(c.value)<>'string' or not groups ? (c.value #>> '{}')) then return false; end if;
  if exists(select from jsonb_each(seats) p
    left join sportmap.active_session_seats(game) s on s.seat_key=p.key and not sportmap.group_blocked(actor,s.user_id)
    where s.seat_key is null or jsonb_typeof(p.value)<>'string' or not groups ? (p.value #>> '{}'))
    then return false; end if;
  return true;
end
$$;

create function sportmap.current_court_grouping(game sportmap.games,sheet sportmap.session_court_rotations,actor uuid)
returns jsonb language sql stable set search_path='' as $$
  select case when sheet.revision=game.schedule_revision then jsonb_set(sheet.grouping,'{seats}',(
    select coalesce(jsonb_object_agg(s.seat_key,sheet.grouping->'seats'->s.seat_key),'{}')
    from sportmap.active_session_seats(game) s
    where sheet.grouping->'seats' ? s.seat_key and not sportmap.group_blocked(actor,s.user_id)
  )) else sportmap.empty_court_grouping() end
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
    'people',people,'grouping',case when can_edit and sportmap.court_groups_supported(game,plan)
      then sportmap.current_court_grouping(game,sheet,actor) end);
end
$$;

create or replace function public.sportmap_update_court_rotation_v2(
  target_game text, expected_revision integer, expected_version integer, request_id uuid, operation text,
  seat_key text, presence text, assignments jsonb, winning_sides jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  game sportmap.games%rowtype;
  sheet sportmap.session_court_rotations%rowtype;
  previous sportmap.session_write_receipts%rowtype;
  plan jsonb;
  chosen_count integer;
  court_count integer;
  players_per_side integer;
  fingerprint bytea;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if request_id is null or expected_version is null or operation is null or operation not in ('presence','start','finish','discard','groups')
    or (operation<>'presence' and (seat_key is not null or presence is not null))
    or (operation not in ('start','groups') and assignments is not null)
    or (operation<>'finish' and winning_sides is not null) or coalesce(octet_length(winning_sides::text),0)>512
    or coalesce(octet_length(assignments::text),0)>(case when operation='groups' then 12000 else 8000 end)
    then return 'invalid'; end if;
  fingerprint:=sha256(convert_to(jsonb_build_array('badminton-rotation',target_game,expected_revision,expected_version,operation,seat_key,presence,assignments)::text,'UTF8'));
  if winning_sides is not null then
    fingerprint:=sha256(fingerprint||convert_to(winning_sides::text,'UTF8'));
  end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select * into game from sportmap.games g where g.id=target_game for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  if not sportmap.can_read_court_rotation(game,actor) then return 'unavailable'; end if;
  select * into previous from sportmap.session_write_receipts r where r.actor_id=actor and r.request_id=sportmap_update_court_rotation_v2.request_id;
  if found then return case when previous.fingerprint=fingerprint then 'saved' else 'invalid' end; end if;
  if game.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  if not sportmap.court_rotation_can_run(game) then return 'unavailable'; end if;
  select * into sheet from sportmap.session_court_rotations where game_id=game.id;
  if coalesce(sheet.version,0)<>expected_version then return 'stale'; end if;
  if sheet.revision is distinct from game.schedule_revision then
    sheet.present:='{}'::jsonb;
    sheet.running:=null;
    sheet.grouping:=sportmap.empty_court_grouping();
  end if;
  plan:=sportmap.session_court_plan(game);

  if operation='groups' then
    if not sportmap.court_groups_supported(game,plan) then return 'unavailable'; end if;
    if sheet.running is not null then return 'playing'; end if;
    if not sportmap.valid_court_grouping(game,plan,actor,assignments) then return 'invalid'; end if;
    if plan->>'mode'='fixed' and exists(select from sportmap.badminton_pair_seats(game) p
      where assignments->'seats'->>p.first_seat is distinct from assignments->'seats'->>p.second_seat)
      then return 'pairs'; end if;
    sheet.grouping:=assignments;
  elsif operation='presence' then
    if presence is null or presence not in ('absent','ready','rest')
      or not exists(select from sportmap.active_session_seats(game) s where s.seat_key=sportmap_update_court_rotation_v2.seat_key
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
    players_per_side:=sportmap.court_players_per_side(game,plan);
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
      if plan->>'rotation'='winner-stays' then
        if not sportmap.valid_court_winners(sheet.running,winning_sides) then return 'invalid'; end if;
      elsif winning_sides is not null then return 'invalid';
      end if;
      select count(*)+1 into court_count from sportmap.session_court_rounds r where r.game_id=game.id;
      insert into sportmap.session_court_rounds(game_id,round_number,revision,assignments,winners)
      values(game.id,court_count,game.schedule_revision,sheet.running,winning_sides);
    end if;
    sheet.running:=null;
  end if;
  insert into sportmap.session_court_rotations as r(game_id,revision,version,present,running,grouping)
  values(game.id,game.schedule_revision,expected_version+1,sheet.present,sheet.running,sheet.grouping)
  on conflict (game_id) do update set revision=excluded.revision,version=excluded.version,
    present=excluded.present,running=excluded.running,grouping=excluded.grouping;
  insert into sportmap.session_write_receipts values(actor,request_id,fingerprint,'corrected');
  return 'saved';
end
$$;

revoke all on function sportmap.empty_court_grouping(),sportmap.court_groups_supported(sportmap.games,jsonb),
  sportmap.valid_court_grouping(sportmap.games,jsonb,uuid,jsonb),
  sportmap.current_court_grouping(sportmap.games,sportmap.session_court_rotations,uuid)
  from public,anon,authenticated,sportmap_discovery_reader;
notify pgrst,'reload schema';
