insert into sportmap.session_preset_catalog values
  ('badminton','doubles-social',1,'doubles','social'),
  ('badminton','singles-partner',1,'singles','social'),
  ('badminton','drills',1,'doubles','practice');

create function sportmap.valid_badminton_plan(plan jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
begin
  if jsonb_typeof(plan) is distinct from 'object' or octet_length(plan::text)>2200
    or plan - array['version','courts','mode','event','score','partialAttendance','hostGuides','loanRackets','shuttle','shuttleProvider','shuttleFee'] <> '{}'
    or plan->'version' is distinct from '1'::jsonb or jsonb_typeof(plan->'courts') is distinct from 'array'
    or jsonb_typeof(plan->'partialAttendance') is distinct from 'boolean'
    or jsonb_typeof(plan->'hostGuides') is distinct from 'boolean' or jsonb_typeof(plan->'loanRackets') is distinct from 'boolean'
    or not coalesce(plan->>'mode' in ('singles','fixed','rotation'),false)
    or not coalesce(plan->>'event' in ('open','women','men','mixed'),false)
    or not coalesce(plan->>'score' in ('casual','bwf-3x21-v1','bwf-3x15-v2'),false)
    or not coalesce(plan->>'shuttle' in ('unspecified','feather','plastic'),false)
    or not coalesce(plan->>'shuttleProvider' in ('unspecified','host','bring'),false)
    or not coalesce(plan->>'shuttleFee' in ('unknown','included','separate'),false)
  then return false; end if;
  return jsonb_array_length(plan->'courts') between 1 and 16
   and (plan->>'mode'<>'singles' or plan->>'event'='open')
   and not exists(select from jsonb_array_elements(plan->'courts') c
     where jsonb_typeof(c)<>'string' or char_length(c#>>'{}')>24 or c#>>'{}'<>btrim(c#>>'{}')
       or c#>>'{}' ~ '[[:cntrl:]]' or not sportmap.valid_game_description(c#>>'{}'))
   and not exists(select from jsonb_array_elements_text(plan->'courts') c
     where c<>'' group by lower(c) having count(*)>1);
end
$$;

create function sportmap.badminton_plan_limit(plan jsonb, format text)
returns integer language sql immutable set search_path='' as $$
  select jsonb_array_length(plan->'courts') * case
    when format='singles' and plan->>'mode'='singles' then 2
    when format='doubles' and plan->>'mode' in ('fixed','rotation') then 4 else 0 end
$$;

-- The plan is part of the public brief and is copied into every session revision.
-- A deferred assertion allows the reservation RPC to set capacity in the same transaction.
create function sportmap.assert_badminton_capacity() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  plan jsonb;
  slot_limit integer;
  format text;
begin
  select g.brief->'badminton',g.sport_domain->>'formatId',c.simultaneous into plan, format, slot_limit
  from sportmap.games g left join sportmap.session_capacity c on c.game_id=g.id
  where g.id=case when tg_table_name='games' then (to_jsonb(new)->>'id') else coalesce(to_jsonb(new),to_jsonb(old))->>'game_id' end;
  if plan is not null and (slot_limit is null or slot_limit>sportmap.badminton_plan_limit(plan,format)) then
    raise check_violation using message='Badminton court capacity does not match the session format';
  end if;
  return null;
end
$$;
create constraint trigger badminton_game_capacity after insert or update of brief, sport_domain on sportmap.games
deferrable initially deferred for each row execute function sportmap.assert_badminton_capacity();
create constraint trigger badminton_capacity_plan after insert or update of simultaneous or delete on sportmap.session_capacity
deferrable initially deferred for each row execute function sportmap.assert_badminton_capacity();

create function public.sportmap_editable_badminton_plan(target_game text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('plan',g.brief->'badminton','format',g.sport_domain->>'formatId',
    'revision',g.schedule_revision,'simultaneous',c.simultaneous,'participantLimit',c.participant_limit)
  from sportmap.games g join sportmap.session_capacity c on c.game_id=g.id
  where g.id=target_game and g.host_user_id=auth.uid() and g.brief ? 'badminton'
    and g.status='open' and g.starts_at>now()
    and public.sportmap_account_access() and sportmap.guest_seats_enabled(g)
$$;

create function public.sportmap_change_badminton_plan(
  target_game text, expected_revision integer, request_id uuid, plan jsonb, playing integer
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  game sportmap.games%rowtype;
  capacity sportmap.session_capacity%rowtype;
  previous sportmap.session_write_receipts%rowtype;
  tick timestamptz:=clock_timestamp();
  fingerprint bytea:=sha256(convert_to(jsonb_build_array('badminton',target_game,expected_revision,plan,playing)::text,'UTF8'));
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if request_id is null or not sportmap.valid_badminton_plan(plan) or playing is null or playing<1 then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select * into game from sportmap.games where id=target_game for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  if not sportmap.guest_seats_enabled(game) or not (game.brief ? 'badminton') then return 'unavailable'; end if;
  select * into previous from sportmap.session_write_receipts r
    where r.actor_id=actor and r.request_id=sportmap_change_badminton_plan.request_id;
  if found then return case when previous.fingerprint=fingerprint then previous.outcome else 'invalid' end; end if;
  if game.status<>'open' or game.starts_at<=tick then return 'unavailable'; end if;
  if game.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  select * into strict capacity from sportmap.session_capacity c where c.game_id=game.id;
  if playing>least(capacity.participant_limit,sportmap.badminton_plan_limit(plan,game.sport_domain->>'formatId')) then return 'invalid'; end if;
  if game.brief->'badminton'=plan and capacity.simultaneous=playing then return 'unchanged'; end if;

  insert into sportmap.game_schedule_history(game_id,revision,venue_id,starts_at,fee_minor,replaced_at,sport_domain)
    values(game.id,game.schedule_revision,game.venue_id,game.starts_at,game.fee_minor,tick,game.sport_domain);
  update sportmap.session_capacity set simultaneous=playing where game_id=game.id;
  update sportmap.games set brief=jsonb_set(brief,'{badminton}',plan),schedule_revision=schedule_revision+1 where id=game.id;
  update sportmap.participations
    set status=case when status in ('confirmed','needs_reconfirmation') then 'needs_reconfirmation' else 'schedule_changed' end,
      offer_expires_at=case when status in ('confirmed','needs_reconfirmation') then least(game.starts_at,tick+interval '24 hours') end
    where game_id=game.id and status in ('confirmed','needs_reconfirmation','pending','waitlisted','offered');
  insert into sportmap.session_write_receipts values (actor,request_id,fingerprint,'rescheduled');
  return 'rescheduled';
end
$$;

revoke all on function sportmap.valid_badminton_plan(jsonb),sportmap.badminton_plan_limit(jsonb,text),
  sportmap.assert_badminton_capacity(),public.sportmap_editable_badminton_plan(text),
  public.sportmap_change_badminton_plan(text,integer,uuid,jsonb,integer)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_editable_badminton_plan(text),
  public.sportmap_change_badminton_plan(text,integer,uuid,jsonb,integer) to authenticated;

create or replace function sportmap.valid_session_brief(sport text,b jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare k text; v jsonb; n numeric; allowed text[];
begin
 if b is null or jsonb_typeof(b)<>'object' then return false; end if;
 if b ? 'badminton' then
  if sport<>'badminton' or not sportmap.valid_badminton_plan(b->'badminton') then return false; end if;
  b:=b-'badminton';
 end if;
 if octet_length(b::text)>1024 then return false; end if;
 allowed:=array['cost','amount','unit','duration','booking'];
 if sport='running' then allowed:=allowed||array['distance_km','pace_min','pace_max','multiple_paces'];
 elsif sport='cycling' then allowed:=allowed||array['distance_km','speed_min','speed_max','regroup'];
 elsif sport='pickleball' then allowed:=allowed||array['dupr_min','dupr_max']; end if;
 for k,v in select * from jsonb_each(b) loop
  if not(k=any(allowed)) then return false; end if;
  if k in('cost','unit','booking') then
   if jsonb_typeof(v)<>'string' then return false; end if;
   if k='cost' and b->>k not in('unknown','free','shared','estimate') then return false; end if;
   if k='unit' and b->>k not in('person','session') then return false; end if;
   if k='booking' and (sport in('running','cycling') or b->>k not in('unknown','host-confirmed')) then return false; end if;
  elsif k in('multiple_paces','regroup') then
   if jsonb_typeof(v)<>'boolean' then return false; end if;
  else
   if jsonb_typeof(v)<>'number' then return false; end if;
   n:=(b->>k)::numeric;
   if k='amount' and (n<1 or n>5000000 or trunc(n)<>n) then return false; end if;
   if k='duration' and (n<15 or n>720 or trunc(n)<>n) then return false; end if;
   if k='distance_km' and ((sport='running' and (n<.5 or n>200)) or (sport='cycling' and(n<1 or n>1000))) then return false; end if;
   if k in('pace_min','pace_max') and(n<120 or n>1800 or trunc(n)<>n) then return false; end if;
   if k in('speed_min','speed_max') and(n<5 or n>80) then return false; end if;
   if k in('dupr_min','dupr_max') and(n<0 or n>10) then return false; end if;
  end if;
 end loop;
 if b->>'cost'='estimate' then
  if not(b?'amount' and b?'unit') then return false; end if;
 elsif b?'amount' or b?'unit' then return false; end if;
 if (b?'pace_min')<>(b?'pace_max') or (b?'speed_min')<>(b?'speed_max') or (b?'dupr_min')<>(b?'dupr_max') then return false; end if;
 if (b?'pace_min' and (b->>'pace_min')::numeric>(b->>'pace_max')::numeric)
  or (b?'speed_min' and (b->>'speed_min')::numeric>(b->>'speed_max')::numeric)
  or (b?'dupr_min' and (b->>'dupr_min')::numeric>(b->>'dupr_max')::numeric) then return false; end if;
 return true;
end $$;
notify pgrst,'reload schema';
