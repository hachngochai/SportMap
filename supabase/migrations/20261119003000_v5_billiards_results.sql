create table sportmap.billiards_duel_results (
  game_id text not null references sportmap.games on delete cascade,
  revision integer not null check(revision>=0),
  version integer not null check(version>=1),
  opponent_id uuid references auth.users on delete set null,
  host_score integer not null check(host_score between 0 and 10000),
  opponent_score integer not null check(opponent_score between 0 and 10000),
  recorded_at timestamptz not null default clock_timestamp(),
  primary key(game_id,revision,version)
);
alter table sportmap.billiards_duel_results enable row level security;
revoke all on sportmap.billiards_duel_results from public,anon,authenticated,sportmap_discovery_reader;

create function sportmap.billiards_duel_opponent(g sportmap.games)
returns uuid language sql stable set search_path='' as $$
  select p.player_id from sportmap.participations p
  where p.game_id=g.id and p.status='confirmed' and p.player_id<>g.host_user_id
    and not sportmap.group_blocked(g.host_user_id,p.player_id)
  order by p.requested_at,p.player_id limit 1
$$;

create function public.sportmap_billiards_duel_result(target_game text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('title',g.title_vi,'revision',g.schedule_revision,'version',coalesce(r.version,0),
    'discipline',g.brief#>>'{billiards,discipline}','target',g.brief#>'{billiards,target}',
    'canEdit',g.host_user_id=auth.uid(),
    'hostScore',case when r.opponent_id=other.actor then r.host_score end,
    'opponentScore',case when r.opponent_id=other.actor then r.opponent_score end)
  from sportmap.games g
  cross join lateral (select sportmap.billiards_duel_opponent(g) actor) other
  left join lateral (
    select v.version,v.opponent_id,v.host_score,v.opponent_score from sportmap.billiards_duel_results v
    where v.game_id=g.id and v.revision=g.schedule_revision order by v.version desc limit 1
  ) r on true
  where g.id=target_game and g.brief#>>'{billiards,program}'='duel' and g.starts_at<=now()
    and g.status in ('open','closed') and public.sportmap_account_access()
    and sportmap.guest_seats_enabled(g) and other.actor is not null and auth.uid() in (g.host_user_id,other.actor)
$$;

create function public.sportmap_record_billiards_duel_result(
  target_game text,expected_revision integer,expected_version integer,request_id uuid,host_score integer,opponent_score integer
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  opponent uuid;
  current_version integer;
  score_limit integer;
  receipt sportmap.session_write_receipts%rowtype;
  payload bytea:=sha256(convert_to(jsonb_build_array('billiards-result',target_game,expected_revision,expected_version,host_score,opponent_score)::text,'UTF8'));
begin
  if not public.sportmap_account_access() then return 'unavailable'; end if;
  if request_id is null or host_score is null or opponent_score is null or expected_version is null then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select * into g from sportmap.games g0 where g0.id=target_game for update;
  if not found or g.host_user_id is distinct from actor or g.brief#>>'{billiards,program}' is distinct from 'duel'
    or not sportmap.guest_seats_enabled(g) or g.starts_at>clock_timestamp() or g.status not in ('open','closed')
  then return 'unavailable'; end if;
  opponent:=sportmap.billiards_duel_opponent(g);
  if opponent is null then return 'unavailable'; end if;
  select * into receipt from sportmap.session_write_receipts r
  where r.actor_id=actor and r.request_id=sportmap_record_billiards_duel_result.request_id;
  if found then return case when receipt.fingerprint=payload then 'saved' else 'invalid' end; end if;
  select coalesce(max(r.version),0) into current_version from sportmap.billiards_duel_results r
  where r.game_id=g.id and r.revision=g.schedule_revision;
  if g.schedule_revision is distinct from expected_revision or current_version<>expected_version then return 'stale'; end if;
  score_limit:=coalesce((g.brief#>>'{billiards,target}')::integer,10000);
  if host_score not between 0 and score_limit or opponent_score not between 0 and score_limit then return 'invalid'; end if;
  insert into sportmap.billiards_duel_results(game_id,revision,version,opponent_id,host_score,opponent_score)
  values(g.id,g.schedule_revision,current_version+1,opponent,host_score,opponent_score);
  insert into sportmap.session_write_receipts values(actor,request_id,payload,'corrected');
  return 'saved';
end
$$;

revoke all on function sportmap.billiards_duel_opponent(sportmap.games),public.sportmap_billiards_duel_result(text),
  public.sportmap_record_billiards_duel_result(text,integer,integer,uuid,integer,integer)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_billiards_duel_result(text),
  public.sportmap_record_billiards_duel_result(text,integer,integer,uuid,integer,integer) to authenticated;
notify pgrst,'reload schema';
