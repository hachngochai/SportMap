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
    where auth.uid() is not null and c.country_code = country
      and ((i.status = 'open' and i.expires_at > now())
        or (i.status = 'converted' and (i.host_id = auth.uid() or exists (
          select from sportmap.intent_interests x where x.intent_id = i.id and x.user_id = auth.uid()))))
    order by i.created_at desc,i.id limit 50
  ) cards
$$;
