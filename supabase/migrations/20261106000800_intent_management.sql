alter table sportmap.play_intents add column extended boolean not null default false;
create index play_intents_recent_idx on sportmap.play_intents(created_at desc,id desc);

create function public.sportmap_play_intents_page(
  country text, filter_city text, filter_sport text, mine_only boolean, before_intent uuid
) returns jsonb language sql stable security definer set search_path = '' as $$
  with anchor as (
    select i.created_at,i.id from sportmap.play_intents i
    join sportmap.cities c on c.id=i.city_id and c.country_code=country
    where i.id=before_intent
  ), selected as (
    select i.*,c.name_vi as city,c.time_zone
    from sportmap.play_intents i
    join sportmap.cities c on c.id=i.city_id and c.country_code=country
    join sportmap.countries co on co.code=c.country_code and co.core_features_enabled
    where (select auth.uid()) is not null
      and (filter_city is null or i.city_id=filter_city)
      and (filter_sport is null or i.sport_id=filter_sport)
      and (before_intent is null or (i.created_at,i.id) < (select a.created_at,a.id from anchor a))
      and (
        (mine_only and i.host_id=(select auth.uid()))
        or (not mine_only and (
          (i.status='open' and i.expires_at>now())
          or (i.status='converted' and (i.host_id=(select auth.uid()) or exists(
            select from sportmap.intent_interests x where x.intent_id=i.id and x.user_id=(select auth.uid())
          )))
        ))
      )
    order by i.created_at desc,i.id desc limit 21
  ), cards as (
    select i.id,s.name_vi as sport,i.city,i.time_zone,i.description,i.preferred_time,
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

create function public.sportmap_edit_play_intent(target_intent uuid,intent_text text,preferred text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  clean_text text := btrim(replace(replace(intent_text,chr(13)||chr(10),chr(10)),chr(13),chr(10)));
begin
  if clean_text is null or char_length(clean_text) not between 1 and 500 or not sportmap.valid_game_description(clean_text)
    or preferred is null or preferred not in ('flexible','weekday-evening','weekend') then return 'invalid'; end if;
  update sportmap.play_intents i set description=clean_text,preferred_time=preferred
  from sportmap.cities c join sportmap.countries co on co.code=c.country_code and co.core_features_enabled
  where i.id=target_intent and i.host_id=(select auth.uid()) and i.city_id=c.id
    and i.status='open' and i.expires_at>clock_timestamp();
  return case when found then 'saved' else 'unavailable' end;
end
$$;

create function public.sportmap_extend_play_intent(target_intent uuid)
returns text language plpgsql security definer set search_path = '' as $$
begin
  update sportmap.play_intents i set expires_at=i.expires_at+interval '7 days',extended=true
  from sportmap.cities c join sportmap.countries co on co.code=c.country_code and co.core_features_enabled
  where i.id=target_intent and i.host_id=(select auth.uid()) and i.city_id=c.id
    and i.status='open' and not i.extended and i.expires_at>clock_timestamp()
    and i.expires_at<=clock_timestamp()+interval '2 days';
  return case when found then 'saved' else 'unavailable' end;
end
$$;

revoke all on function public.sportmap_play_intents_page(text,text,text,boolean,uuid),
  public.sportmap_edit_play_intent(uuid,text,text),public.sportmap_extend_play_intent(uuid) from public,anon,authenticated;
grant execute on function public.sportmap_play_intents_page(text,text,text,boolean,uuid),
  public.sportmap_edit_play_intent(uuid,text,text),public.sportmap_extend_play_intent(uuid) to authenticated;
