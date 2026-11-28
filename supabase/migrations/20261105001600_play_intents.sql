create table sportmap.play_intents (
  id uuid primary key,
  host_id uuid not null references auth.users on delete cascade,
  sport_id text not null references sportmap.sports,
  city_id text not null references sportmap.cities,
  description text not null check (char_length(description) between 1 and 500 and sportmap.valid_game_description(description)),
  preferred_time text not null check (preferred_time in ('flexible','weekday-evening','weekend')),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  status text not null default 'open' check (status in ('open','converted','cancelled')),
  game_id text references sportmap.games on delete set null
);
alter table sportmap.play_intents enable row level security;
create index play_intents_city_idx on sportmap.play_intents (city_id,sport_id,expires_at) where status = 'open';
create index play_intents_host_idx on sportmap.play_intents (host_id,created_at desc);
create table sportmap.intent_interests (
  intent_id uuid not null references sportmap.play_intents on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  primary key (intent_id,user_id)
);
alter table sportmap.intent_interests enable row level security;
create index intent_interests_user_idx on sportmap.intent_interests (user_id,intent_id);

create function public.sportmap_create_play_intent(request_id uuid,target_sport text,target_city text,intent_text text,preferred text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); existing sportmap.play_intents%rowtype;
  clean_text text := btrim(replace(replace(intent_text,chr(13) || chr(10),chr(10)),chr(13),chr(10)));
begin
  if actor is null then return 'forbidden'; end if;
  if request_id is null or intent_text is null or char_length(clean_text) not between 1 and 500
    or not sportmap.valid_game_description(clean_text) or preferred is null
    or preferred not in ('flexible','weekday-evening','weekend')
    or not exists (select from sportmap.sports where id = target_sport)
    or not exists (select from sportmap.cities c join sportmap.countries co on co.code = c.country_code
      where c.id = target_city and co.core_features_enabled)
  then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:intent:' || actor::text,0));
  select * into existing from sportmap.play_intents where id = request_id;
  if found then return case when existing.host_id = actor and existing.sport_id = target_sport
    and existing.city_id = target_city and existing.description = clean_text and existing.preferred_time = preferred
    then 'saved' else 'unavailable' end; end if;
  if (select count(*) from sportmap.play_intents where host_id = actor and status = 'open' and expires_at > now()) >= 10
    then return 'limited'; end if;
  insert into sportmap.play_intents (id,host_id,sport_id,city_id,description,preferred_time)
  values (request_id,actor,target_sport,target_city,clean_text,preferred);
  return 'saved';
end
$$;

create function public.sportmap_list_play_intents(country text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(row_to_json(cards) order by cards.created_at desc),'[]'::jsonb) from (
    select i.id,s.name_vi as sport,c.name_vi as city,i.description,i.preferred_time,i.status,
      i.created_at,i.expires_at,i.host_id = auth.uid() as mine,
      (select count(*)::integer from sportmap.intent_interests x where x.intent_id = i.id) as interest_count,
      exists (select from sportmap.intent_interests x where x.intent_id = i.id and x.user_id = auth.uid()) as interested,
      case when v.is_public and g.status = 'open' then g.id end as game_id
    from sportmap.play_intents i
    join sportmap.sports s on s.id = i.sport_id
    join sportmap.cities c on c.id = i.city_id
    join sportmap.countries co on co.code = c.country_code and co.core_features_enabled
    left join sportmap.games g on g.id = i.game_id
    left join sportmap.venues v on v.id = g.venue_id
    where auth.uid() is not null and c.country_code = country
      and ((i.status = 'open' and i.expires_at > now())
        or (i.status = 'converted' and (i.host_id = auth.uid() or exists (
          select from sportmap.intent_interests x where x.intent_id = i.id and x.user_id = auth.uid()))))
    order by i.created_at desc,i.id limit 50
  ) cards
$$;

create function public.sportmap_set_intent_interest(target_intent uuid,wants_to_play boolean)
returns text
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); intent sportmap.play_intents%rowtype;
begin
  if actor is null or wants_to_play is null then return 'forbidden'; end if;
  select * into intent from sportmap.play_intents where id = target_intent for update;
  if not found or intent.host_id = actor or intent.status <> 'open' or intent.expires_at <= now()
    or not exists (select from sportmap.cities c join sportmap.countries co on co.code = c.country_code
      where c.id = intent.city_id and co.core_features_enabled) then return 'unavailable'; end if;
  if wants_to_play then
    if (select count(*) from sportmap.intent_interests where intent_id = target_intent) >= 200
      and not exists (select from sportmap.intent_interests where intent_id = target_intent and user_id = actor)
      then return 'limited'; end if;
    insert into sportmap.intent_interests values (target_intent,actor) on conflict do nothing;
  else
    delete from sportmap.intent_interests where intent_id = target_intent and user_id = actor;
  end if;
  return 'saved';
end
$$;

create function public.sportmap_convert_play_intent(target_intent uuid,target_game text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); intent sportmap.play_intents%rowtype; game sportmap.games%rowtype;
begin
  if actor is null then return 'forbidden'; end if;
  select * into intent from sportmap.play_intents where id = target_intent for update;
  if not found or intent.host_id <> actor then return 'forbidden'; end if;
  if intent.status = 'converted' and intent.game_id = target_game then return 'saved'; end if;
  if intent.status <> 'open' or intent.expires_at <= now() then return 'unavailable'; end if;
  select * into game from sportmap.games where id = target_game for update;
  if not found or game.host_user_id is distinct from actor or game.sport_id <> intent.sport_id
    or game.status <> 'open' or game.starts_at <= now()
    or not exists (
      select from sportmap.venues v join sportmap.cities c on c.id = v.city_id
      join sportmap.cities area on area.id = intent.city_id and area.country_code = c.country_code
      join sportmap.countries co on co.code = c.country_code and co.core_features_enabled
      where v.id = game.venue_id and v.is_public
    ) then return 'unavailable'; end if;
  update sportmap.play_intents set status = 'converted',game_id = target_game where id = target_intent;
  insert into sportmap.user_notifications (recipient_id,kind,target_path,dedup_key)
  select x.user_id,'intent_converted','/games/' || target_game || '/join','intent:' || target_intent::text
  from sportmap.intent_interests x where x.intent_id = target_intent
  on conflict do nothing;
  return 'saved';
end
$$;

create function public.sportmap_cancel_play_intent(target_intent uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
begin
  update sportmap.play_intents set status = 'cancelled'
  where id = target_intent and host_id = (select auth.uid()) and status = 'open';
  return case when found then 'saved' else 'unavailable' end;
end
$$;

revoke all on function public.sportmap_create_play_intent(uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.sportmap_create_play_intent(uuid,text,text,text,text) to authenticated;

revoke all on function public.sportmap_list_play_intents(text) from public,anon,authenticated;
grant execute on function public.sportmap_list_play_intents(text) to authenticated;

revoke all on function public.sportmap_set_intent_interest(uuid,boolean) from public,anon,authenticated;
grant execute on function public.sportmap_set_intent_interest(uuid,boolean) to authenticated;

revoke all on function public.sportmap_convert_play_intent(uuid,text) from public,anon,authenticated;
grant execute on function public.sportmap_convert_play_intent(uuid,text) to authenticated;

revoke all on function public.sportmap_cancel_play_intent(uuid) from public,anon,authenticated;
grant execute on function public.sportmap_cancel_play_intent(uuid) to authenticated;
