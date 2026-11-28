-- Keep recruitment for a regular group separate from committing to a session.
alter table sportmap.play_intents add column purpose text not null default 'session'
  check (purpose in ('session','regular'));
alter table sportmap.play_intents add constraint regular_intents_do_not_convert
  check (purpose = 'session' or (status <> 'converted' and game_id is null));

create function public.sportmap_create_play_intent_v2(request_id uuid,target_sport text,target_city text,intent_text text,preferred text, target_purpose text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); existing sportmap.play_intents%rowtype;
  clean_text text := btrim(replace(replace(intent_text,chr(13) || chr(10),chr(10)),chr(13),chr(10)));
begin
  if actor is null then return 'forbidden'; end if;
  if target_purpose is null or target_purpose not in ('session','regular') then return 'invalid'; end if;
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
    and existing.city_id = target_city and existing.description = clean_text and existing.preferred_time = preferred and existing.purpose = target_purpose
    then 'saved' else 'unavailable' end; end if;
  if (select count(*) from sportmap.play_intents where host_id = actor and status = 'open' and expires_at > now()) >= 10
    then return 'limited'; end if;
  insert into sportmap.play_intents (id,host_id,sport_id,city_id,description,preferred_time,purpose)
  values (request_id,actor,target_sport,target_city,clean_text,preferred,target_purpose)
  on conflict (id) do nothing;
  if not found then return 'unavailable'; end if;
  return 'saved';
end
$$;

-- Retain the signature used by existing clients.
create or replace function public.sportmap_create_play_intent(
  request_id uuid,target_sport text,target_city text,intent_text text,preferred text
) returns text language sql security definer set search_path = '' as $$
  select public.sportmap_create_play_intent_v2(request_id,target_sport,target_city,intent_text,preferred,'session')
$$;

create function public.sportmap_play_intents_page_v2(
  country text, filter_city text, filter_sport text, mine_only boolean, before_intent uuid, filter_purpose text
) returns jsonb language sql stable security definer set search_path = '' as $$
  with eligible as not materialized (
    select i.*,c.name_vi as city,c.time_zone
    from sportmap.play_intents i
    join sportmap.cities c on c.id=i.city_id and c.country_code=country
    join sportmap.countries co on co.code=c.country_code and co.core_features_enabled
    where (select auth.uid()) is not null
      and (filter_city is null or i.city_id=filter_city)
      and (filter_sport is null or i.sport_id=filter_sport)
      and (filter_purpose is null or i.purpose=filter_purpose)
      and (
        (mine_only and i.host_id=(select auth.uid()))
        or (not mine_only and (
          (i.status='open' and i.expires_at>now())
          or (i.status='converted' and (i.host_id=(select auth.uid()) or exists(
            select from sportmap.intent_interests x where x.intent_id=i.id and x.user_id=(select auth.uid())
          )))
        ))
      )
  ), selected as (
    select i.* from eligible i
    where before_intent is null
      or (i.created_at,i.id) < (select a.created_at,a.id from eligible a where a.id=before_intent)
    order by i.created_at desc,i.id desc limit 21
  ), cards as (
    select i.id,s.name_vi as sport,i.city,i.time_zone,i.description,i.preferred_time,i.purpose,
      case when i.status='open' and i.expires_at<=now() then 'expired' else i.status end as status,
      i.created_at,i.expires_at,i.host_id=(select auth.uid()) as mine,
      i.status='open' and not i.extended and i.expires_at>now() and i.expires_at<=now()+interval '2 days'
        and i.host_id=(select auth.uid()) as can_extend,
      (select count(*)::integer from sportmap.intent_interests x where x.intent_id=i.id) as interest_count,
      exists(select from sportmap.intent_interests x where x.intent_id=i.id and x.user_id=(select auth.uid())) as interested,
      case when v.is_public and g.status in ('open','closed','cancelled') then g.id end as game_id
    from selected i join sportmap.sports s on s.id=i.sport_id
    left join sportmap.games g on g.id=i.game_id
    left join sportmap.venues v on v.id=g.venue_id
    order by i.created_at desc,i.id desc limit 20
  )
  select jsonb_build_object(
    'intents',coalesce(jsonb_agg(to_jsonb(cards) order by created_at desc,id desc),'[]'::jsonb),
    'older',case when (select count(*) from selected)>20 then (array_agg(id order by created_at,id))[1] end
  )
  from cards
$$;

create or replace function public.sportmap_convert_play_intent(target_intent uuid,target_game text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); intent sportmap.play_intents%rowtype; game sportmap.games%rowtype;
begin
  if actor is null then return 'forbidden'; end if;
  select * into intent from sportmap.play_intents where id = target_intent for update;
  if not found or intent.host_id <> actor then return 'forbidden'; end if;
  if intent.purpose <> 'session' then return 'unavailable'; end if;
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

create or replace function public.sportmap_intent_draft(target_intent uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',i.id,'sport',i.sport_id,'city',i.city_id,'description',i.description)
 from sportmap.play_intents i join sportmap.cities c on c.id=i.city_id
 join sportmap.countries co on co.code=c.country_code and co.core_features_enabled
 where i.id=target_intent and i.host_id=auth.uid() and i.purpose='session' and i.status='open' and i.expires_at>clock_timestamp()
$$;

create or replace function public.sportmap_intent_games(target_intent uuid)
returns table(game_id text,title text,starts_at timestamptz,time_zone text)
language sql stable security definer set search_path = '' as $$
  select g.id,g.title_vi,g.starts_at,c.time_zone
  from sportmap.play_intents i
  join sportmap.cities area on area.id=i.city_id
  join sportmap.games g on g.host_user_id=i.host_id and g.sport_id=i.sport_id
  join sportmap.venues v on v.id=g.venue_id and v.is_public
  join sportmap.cities c on c.id=v.city_id and c.country_code=area.country_code
  join sportmap.countries co on co.code=c.country_code and co.core_features_enabled
  where i.id=target_intent and i.host_id=(select auth.uid()) and i.purpose='session' and i.status='open' and i.expires_at>now()
    and g.status='open' and g.starts_at>now()
  order by g.starts_at,g.id limit 50
$$;

revoke all on function public.sportmap_create_play_intent_v2(uuid,text,text,text,text,text),
  public.sportmap_play_intents_page_v2(text,text,text,boolean,uuid,text) from public,anon,authenticated;
grant execute on function public.sportmap_create_play_intent_v2(uuid,text,text,text,text,text),
  public.sportmap_play_intents_page_v2(text,text,text,boolean,uuid,text) to authenticated;

-- Older Workers do not understand the regular purpose. Keep their old projection.
create or replace function public.sportmap_play_intents_page(
  country text, filter_city text, filter_sport text, mine_only boolean, before_intent uuid
) returns jsonb language sql stable security definer set search_path = '' as $$
  with page as (
    select public.sportmap_play_intents_page_v2(country,filter_city,filter_sport,mine_only,before_intent,'session') as data
  )
  select jsonb_set(data, '{intents}', coalesce((
    select jsonb_agg(card - 'purpose' order by ordinal)
    from jsonb_array_elements(data->'intents') with ordinality as items(card,ordinal)
  ), '[]'::jsonb)) from page
$$;

create or replace function public.sportmap_list_play_intents(country text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(row_to_json(cards) order by cards.created_at desc),'[]'::jsonb) from (
    select i.id,s.name_vi as sport,c.name_vi as city,i.description,i.preferred_time,i.status,
      i.created_at,i.expires_at,i.host_id = auth.uid() as mine,
      (select count(*)::integer from sportmap.intent_interests x where x.intent_id = i.id) as interest_count,
      exists (select from sportmap.intent_interests x where x.intent_id = i.id and x.user_id = auth.uid()) as interested,
      case when v.is_public and g.status in ('open','closed','cancelled') then g.id end as game_id
    from sportmap.play_intents i
    join sportmap.sports s on s.id = i.sport_id
    join sportmap.cities c on c.id = i.city_id
    join sportmap.countries co on co.code = c.country_code and co.core_features_enabled
    left join sportmap.games g on g.id = i.game_id
    left join sportmap.venues v on v.id = g.venue_id
    where auth.uid() is not null and c.country_code = country and i.purpose = 'session'
      and ((i.status = 'open' and i.expires_at > now())
        or (i.status = 'converted' and (i.host_id = auth.uid() or exists (
          select from sportmap.intent_interests x where x.intent_id = i.id and x.user_id = auth.uid()))))
    order by i.created_at desc,i.id limit 50
  ) cards
$$;
