alter table sportmap.play_intents add column opponent_format text, add column opponent_intensity text;
alter table sportmap.play_intents add constraint football_opponent_terms check (
  (opponent_format is null and opponent_intensity is null)
  or (sport_id='football' and purpose='opponent' and opponent_format is not null
    and opponent_intensity is not null and opponent_intensity in ('friendly','moderate','competitive'))
);
create index football_opponent_area_idx on sportmap.play_intents(city_id,opponent_format,opponent_intensity,created_at desc,id desc)
  where purpose='opponent' and status='open';

create function public.sportmap_create_football_opponent_intent(
  request_id uuid, target_city text, intent_text text, preferred text, format_id text, intensity text
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  existing sportmap.play_intents%rowtype;
  outcome text;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if request_id is null or intensity is null or intensity not in ('friendly','moderate','competitive')
    or not exists(select from sportmap.sport_domain_catalog c
      cross join lateral jsonb_array_elements(c.definition#>'{disciplines,0,formats}') f
      where c.sport_id='football' and c.version=1 and f->>'id'=format_id)
    or not exists(select from sportmap.cities c where c.id=target_city and sportmap.session_location_capability(c.country_code)=1)
  then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:intent:'||actor::text,0));
  select * into existing from sportmap.play_intents i where i.id=request_id;
  if found and (existing.host_id<>actor or existing.opponent_format is distinct from format_id
    or existing.opponent_intensity is distinct from intensity) then return 'unavailable'; end if;
  outcome:=public.sportmap_create_play_intent_v2(request_id,'football',target_city,intent_text,preferred,'opponent');
  if outcome='saved' and existing.id is null then
    update sportmap.play_intents set opponent_format=format_id,opponent_intensity=intensity where id=request_id and host_id=actor;
  end if;
  return outcome;
end
$$;

revoke all on function public.sportmap_create_football_opponent_intent(uuid,text,text,text,text,text)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_create_football_opponent_intent(uuid,text,text,text,text,text) to authenticated;

create function public.sportmap_play_intents_page_v3(
  country text, filter_city text, filter_sport text, mine_only boolean, before_intent uuid, filter_purpose text, filter_format text, filter_intensity text
) returns jsonb language sql stable security definer set search_path = '' as $$
  with eligible as not materialized (
    select i.*,c.name_vi as city,c.time_zone
    from sportmap.play_intents i
    join sportmap.cities c on c.id=i.city_id and c.country_code=country
    join sportmap.countries co on co.code=c.country_code and co.core_features_enabled
    where public.sportmap_account_access()
      and sportmap.session_location_capability(country)=1
      and (filter_format is null or i.opponent_format=filter_format)
      and (filter_intensity is null or i.opponent_intensity=filter_intensity)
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
    select i.id,s.name_vi as sport,i.city,i.time_zone,i.description,i.preferred_time,i.purpose,i.opponent_format,i.opponent_intensity,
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

revoke all on function public.sportmap_play_intents_page_v3(text,text,text,boolean,uuid,text,text,text) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_play_intents_page_v3(text,text,text,boolean,uuid,text,text,text) to authenticated;
update sportmap.sports set game_fields=game_fields || $football$
[{"id":"intensity","label":{"vi":"Cường độ","en":"Intensity"},"section":"session","options":[{"id":"friendly","label":{"vi":"Giao lưu","en":"Friendly"}},{"id":"moderate","label":{"vi":"Vừa","en":"Moderate"}},{"id":"competitive","label":{"vi":"Thi đấu","en":"Competitive"}}]},{"id":"preferred-role","label":{"vi":"Vị trí sân ưu tiên","en":"Preferred outfield role"},"section":"advanced","options":[{"id":"flexible","label":{"vi":"Linh hoạt","en":"Flexible"}},{"id":"defender","label":{"vi":"Hậu vệ","en":"Defender"}},{"id":"midfield","label":{"vi":"Tiền vệ","en":"Midfielder"}},{"id":"forward","label":{"vi":"Tiền đạo","en":"Forward"}}]},{"id":"surface","label":{"vi":"Mặt sân","en":"Surface"},"section":"advanced","options":[{"id":"synthetic","label":{"vi":"Cỏ nhân tạo","en":"Synthetic turf"}},{"id":"grass","label":{"vi":"Cỏ tự nhiên","en":"Natural grass"}},{"id":"hard","label":{"vi":"Sàn cứng","en":"Hard court"}}]},{"id":"footwear","label":{"vi":"Giày theo quy định sân","en":"Venue footwear rule"},"section":"advanced","options":[{"id":"flat","label":{"vi":"Đế bằng","en":"Flat sole"}},{"id":"turf","label":{"vi":"Đinh dăm","en":"Turf studs"}},{"id":"ask","label":{"vi":"Hỏi chủ sân","en":"Ask venue"}}]},{"id":"jerseys","label":{"vi":"Áo phân đội","en":"Team bibs"},"section":"advanced","options":[{"id":"provided","label":{"vi":"Có áo phân đội","en":"Bibs provided"}},{"id":"bring","label":{"vi":"Tự mang áo sáng và tối","en":"Bring light and dark shirts"}}]},{"id":"referee","label":{"vi":"Trọng tài","en":"Referee"},"section":"advanced","options":[{"id":"yes","label":{"vi":"Có trọng tài","en":"Referee present"}},{"id":"self","label":{"vi":"Hai đội tự điều hành","en":"Self-officiated"}}]},{"id":"halves","label":{"vi":"Hiệp và giờ nghỉ","en":"Periods and break"},"section":"advanced","options":[{"id":"20-5","label":{"vi":"Hai hiệp 20 phút, nghỉ 5 phút","en":"Two 20-minute halves, 5-minute break"}},{"id":"25-5","label":{"vi":"Hai hiệp 25 phút, nghỉ 5 phút","en":"Two 25-minute halves, 5-minute break"}},{"id":"35-10","label":{"vi":"Hai hiệp 35 phút, nghỉ 10 phút","en":"Two 35-minute halves, 10-minute break"}},{"id":"agreed","label":{"vi":"Theo quy ước trong ghi chú","en":"Details in the notes"}}]},{"id":"fee-contents","label":{"vi":"Phí gồm","en":"Fee covers"},"section":"advanced","options":[{"id":"field","label":{"vi":"Tiền sân","en":"Pitch"}},{"id":"referee","label":{"vi":"Tiền sân và trọng tài","en":"Pitch and referee"}},{"id":"all","label":{"vi":"Tiền sân, trọng tài và nước","en":"Pitch, referee and water"}},{"id":"agreed","label":{"vi":"Xem ghi chú chi phí","en":"See cost notes"}}]}]
$football$::jsonb where id='football';
create or replace function sportmap.game_choice_labels(fields jsonb, choices jsonb)
returns jsonb language sql immutable set search_path='' as $$
  select coalesce(jsonb_agg(
    jsonb_build_object('id', f.field->>'id', 'label', f.field->'label', 'value', opt.option->'label')
    || case when f.field ? 'section' then jsonb_build_object('section',f.field->'section') else '{}'::jsonb end
    order by f.ordinality
  ), '[]'::jsonb)
  from jsonb_array_elements(fields) with ordinality as f(field, ordinality)
  cross join lateral jsonb_array_elements(f.field->'options') opt(option)
  where opt.option->>'id' = choices->>(f.field->>'id')
$$;
notify pgrst,'reload schema';
