-- A football opponent post is a request to play against another team.
-- The existing regular_intents_do_not_convert constraint already covers every non-session purpose.
alter table sportmap.play_intents drop constraint play_intents_purpose_check;
alter table sportmap.play_intents add constraint play_intents_purpose_check
  check (purpose in ('session','regular') or (purpose='opponent' and sport_id='football'));

create or replace function public.sportmap_create_play_intent_v2(request_id uuid,target_sport text,target_city text,intent_text text,preferred text, target_purpose text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); existing sportmap.play_intents%rowtype;
  clean_text text := btrim(replace(replace(intent_text,chr(13) || chr(10),chr(10)),chr(13),chr(10)));
begin
  if actor is null then return 'forbidden'; end if;
  if target_purpose is null or target_purpose not in ('session','regular','opponent') then return 'invalid'; end if;
  if target_purpose = 'opponent' and target_sport is distinct from 'football' then return 'invalid'; end if;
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

-- Null retains the legacy v2 feed for Workers that do not render opponent cards.
-- The new Worker asks for 'all' explicitly. Eligibility and the cursor use the same filter.
create or replace function public.sportmap_play_intents_page_v2(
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
      and (
        filter_purpose='all' or i.purpose=filter_purpose
        or (filter_purpose is null and i.purpose<>'opponent')
      )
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
