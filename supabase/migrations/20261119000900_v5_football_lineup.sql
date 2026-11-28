create table sportmap.football_lineups (
  game_id text primary key references sportmap.games on delete cascade,
  schedule_revision integer not null,
  version integer not null check (version > 0),
  assignments jsonb not null check (jsonb_typeof(assignments) = 'object')
);
alter table sportmap.football_lineups enable row level security;
revoke all on sportmap.football_lineups from public,anon,authenticated,sportmap_discovery_reader;

create function sportmap.football_lineup_limits(g sportmap.games)
returns table(side_size integer, concurrent_limit integer)
language sql stable set search_path='' as $$
  select sizes.side_size, least(c.simultaneous, sizes.side_size * 2)
  from sportmap.session_capacity c
  cross join lateral (values (case coalesce(g.sport_domain->>'formatId',g.game_choices->>'format')
    when '5v5' then 5 when 'futsal' then 5 when '7v7' then 7 when '11v11' then 11 end)) sizes(side_size)
  where c.game_id=g.id and g.sport_id='football' and sizes.side_size is not null
$$;
revoke all on function sportmap.football_lineup_limits(sportmap.games) from public,anon,authenticated,sportmap_discovery_reader;

-- The assignment follows an active registration, not an account that withdrew and rejoined.
-- An offline guest seat has its own key until it is transferred.
create function sportmap.football_lineup_seats(g sportmap.games)
returns table(seat_key text, user_id uuid, guest_alias text, recruitment_role text, seat_order timestamptz)
language sql stable set search_path='' as $$
  select encode(sha256(convert_to(g.id||':host:'||g.host_user_id,'UTF8')),'hex'),g.host_user_id,null,null,
    '-infinity'::timestamptz
  from sportmap.session_capacity c where c.game_id=g.id and c.host_plays and g.host_user_id is not null
  union all
  select encode(sha256(convert_to(g.id||':player:'||p.player_id||':'||extract(epoch from p.requested_at),'UTF8')),'hex'),
    p.player_id,null,p.recruitment_position,p.requested_at
  from sportmap.participations p where p.game_id=g.id and p.player_id<>g.host_user_id and p.status='confirmed'
  union all
  select encode(sha256(convert_to(g.id||':guest:'||s.id,'UTF8')),'hex'),null,s.alias,s.position,s.created_at
  from sportmap.game_guest_seats s where s.game_id=g.id and s.state='held'
$$;
revoke all on function sportmap.football_lineup_seats(sportmap.games) from public,anon,authenticated,sportmap_discovery_reader;

create function sportmap.can_read_football_lineup(g sportmap.games, actor uuid)
returns boolean language sql stable set search_path='' as $$
  select actor is not null and g.host_user_id is not null and g.status in ('open','closed') and g.starts_at>now()
    and sportmap.guest_seats_enabled(g)
    and (actor=g.host_user_id or (not sportmap.group_blocked(actor,g.host_user_id)
      and exists(select from sportmap.participations p where p.game_id=g.id and p.player_id=actor and p.status='confirmed')))
$$;
revoke all on function sportmap.can_read_football_lineup(sportmap.games,uuid) from public,anon,authenticated,sportmap_discovery_reader;

create function public.sportmap_football_lineup_access(target_game text)
returns boolean language sql stable security definer set search_path='' as $$
  select public.sportmap_account_access() and exists(
    select from sportmap.games g where g.id=target_game
      and sportmap.can_read_football_lineup(g,auth.uid())
      and exists(select from sportmap.football_lineup_limits(g))
  )
$$;
revoke all on function public.sportmap_football_lineup_access(text) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_football_lineup_access(text) to authenticated;

create function public.sportmap_football_lineup(target_game text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  game sportmap.games%rowtype;
  limits record;
  roster sportmap.football_lineups%rowtype;
  can_edit boolean;
  assignments jsonb;
  seats jsonb;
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
  ) order by s.seat_number),'[]'::jsonb) into seats
  from (
    select x.*,row_number() over(order by x.seat_order,x.seat_key) seat_number
    from sportmap.football_lineup_seats(game) x
  ) s
  left join sportmap.player_profiles p on p.user_id=s.user_id and
    (p.user_id=actor or sportmap.aa_public_recipient(actor,p.id)=p.user_id)
  where (can_edit or assignments ? s.seat_key) and not sportmap.group_blocked(actor,s.user_id);

  return jsonb_build_object('title',game.title_vi,'canEdit',can_edit,'version',coalesce(roster.version,0),
    'revision',game.schedule_revision,'sideSize',limits.side_size,'simultaneous',limits.concurrent_limit,'seats',seats);
end
$$;
revoke all on function public.sportmap_football_lineup(text) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_football_lineup(text) to authenticated;

create function public.sportmap_save_football_lineup(
  target_game text, expected_revision integer, expected_version integer, request_id uuid, assignments jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  game sportmap.games%rowtype;
  limits record;
  roster sportmap.football_lineups%rowtype;
  previous sportmap.session_write_receipts%rowtype;
  fingerprint bytea;
  side_a integer;
  side_b integer;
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

  if exists (select from jsonb_each_text(assignments) a
    left join sportmap.football_lineup_seats(game) s on s.seat_key=a.key and not sportmap.group_blocked(actor,s.user_id)
    where s.seat_key is null or a.value is null or a.value not in ('a','b','reserve'))
  then return 'invalid'; end if;
  select count(*) filter(where a.value='a'),count(*) filter(where a.value='b')
    into side_a,side_b from jsonb_each_text(assignments) a;
  if greatest(side_a,side_b)>limits.side_size or side_a+side_b>limits.concurrent_limit then return 'invalid'; end if;

  insert into sportmap.football_lineups as l values(game.id,game.schedule_revision,expected_version+1,assignments)
  on conflict (game_id) do update set schedule_revision=excluded.schedule_revision,version=excluded.version,assignments=excluded.assignments;
  insert into sportmap.session_write_receipts values(actor,request_id,fingerprint,'corrected');
  return 'saved';
end
$$;
revoke all on function public.sportmap_save_football_lineup(text,integer,integer,uuid,jsonb)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_save_football_lineup(text,integer,integer,uuid,jsonb) to authenticated;
notify pgrst,'reload schema';
