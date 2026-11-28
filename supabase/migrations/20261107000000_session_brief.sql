-- Additive: legacy fee_minor=0 is never interpreted as free. No public table grants.
create function sportmap.valid_session_brief(sport text,b jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare k text; v jsonb; n numeric; allowed text[];
begin
 if b is null or jsonb_typeof(b)<>'object' or octet_length(b::text)>1024 then return false; end if;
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
revoke all on function sportmap.valid_session_brief(text,jsonb) from public,anon,authenticated;
alter table sportmap.games add column brief jsonb not null default '{}'
 check(sportmap.valid_session_brief(sport_id,brief));
grant select(brief) on sportmap.games to sportmap_discovery_reader;
create function sportmap.public_game_brief(target_id text)
returns jsonb language sql stable security definer set search_path='' as $$
 select g.brief from sportmap.games g join sportmap.venues v on v.id=g.venue_id
 where g.id=target_id and g.status in('open','closed','cancelled') and v.is_public
$$;
revoke all on function sportmap.public_game_brief(text) from public,anon,authenticated;
grant execute on function sportmap.public_game_brief(text) to sportmap_discovery_reader;
create function public.sportmap_intent_draft(target_intent uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',i.id,'sport',i.sport_id,'city',i.city_id,'description',i.description)
 from sportmap.play_intents i join sportmap.cities c on c.id=i.city_id
 join sportmap.countries co on co.code=c.country_code and co.core_features_enabled
 where i.id=target_intent and i.host_id=auth.uid() and i.status='open' and i.expires_at>clock_timestamp()
$$;
revoke all on function public.sportmap_intent_draft(uuid) from public,anon,authenticated;
grant execute on function public.sportmap_intent_draft(uuid) to authenticated;
create function public.sportmap_create_game_v2(
 request_id uuid,target_sport_id text,target_venue_id text,local_start timestamp,
 slots integer,game_level text,game_choices jsonb default '{}',game_description text default '',
 game_brief jsonb default '{}',source_intent uuid default null
) returns text language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); new_id text:='game-'||request_id::text; previous sportmap.games%rowtype;
 intent sportmap.play_intents%rowtype; result text;
begin
 if actor is null then return 'forbidden'; end if;
 if not sportmap.valid_session_brief(target_sport_id,game_brief) then return 'invalid_brief'; end if;
 perform pg_advisory_xact_lock(hashtextextended('sportmap:create-game:'||actor::text,0));
 select * into previous from sportmap.games where id=new_id;
 if found then
  if previous.host_user_id is distinct from actor or previous.brief<>game_brief then return 'invalid'; end if;
  if source_intent is not null and not exists(select from sportmap.play_intents where id=source_intent and host_id=actor and game_id=new_id and status='converted') then return 'invalid_intent'; end if;
  return 'created';
 end if;
 if source_intent is not null then
  select * into intent from sportmap.play_intents where id=source_intent for update;
  if not found or intent.host_id<>actor or intent.sport_id<>target_sport_id or intent.status<>'open' or intent.expires_at<=clock_timestamp()
   or not exists(select from sportmap.venues where id=target_venue_id and city_id=intent.city_id) then return 'invalid_intent'; end if;
 end if;
 if game_brief?'amount' and not exists(select from sportmap.venues v join sportmap.cities c on c.id=v.city_id join sportmap.countries co on co.code=c.country_code where v.id=target_venue_id and co.currency='VND') then return 'invalid_brief'; end if;
 begin
  result:=public.sportmap_create_game(request_id,target_sport_id,target_venue_id,local_start,slots,game_level,game_choices,game_description);
  if result<>'created' then return result; end if;
  update sportmap.games set brief=game_brief where id=new_id and host_user_id=actor;
  if source_intent is not null and public.sportmap_convert_play_intent(source_intent,new_id)<>'saved' then
   raise check_violation using message='Intent conversion rejected';
  end if;
  return 'created';
 exception when check_violation then return 'invalid_intent';
 end;
end $$;
revoke all on function public.sportmap_create_game_v2(uuid,text,text,timestamp,integer,text,jsonb,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.sportmap_create_game_v2(uuid,text,text,timestamp,integer,text,jsonb,text,jsonb,uuid) to authenticated;
