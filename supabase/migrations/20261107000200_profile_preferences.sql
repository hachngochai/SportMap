-- One optional preference per sport. Reuse the existing game option catalog and privacy grants.
alter table sportmap.sports add column profile_field text;
update sportmap.sports set profile_field = case
  when id in ('football', 'basketball') then 'position'
  when id in ('badminton', 'pickleball', 'tennis', 'billiards') then 'format'
  when id = 'running' then 'pace'
  when id in ('cycling', 'swimming') then 'style'
end;
alter table sportmap.player_sports add column preference text check (preference ~ '^[a-z0-9-]{1,32}$');

create function public.sportmap_save_discovery_profile_v2(
  target_city text, discovery_mode text, target_time text, target_style text,
  sport_ids text[], area_note text, nickname text, introduction text,
  sport_levels jsonb, target_cell text, sport_preferences jsonb
) returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  saved text;
begin
  if actor is null then return 'forbidden'; end if;
  if sport_preferences is null or jsonb_typeof(sport_preferences) <> 'object'
    or octet_length(sport_preferences::text) > 350 then return 'invalid'; end if;
  if exists (
    select from jsonb_each(sport_preferences) as selected(sport_id, option_value)
    where not coalesce(selected.sport_id = any(sport_ids), false)
      or jsonb_typeof(selected.option_value) <> 'string'
      or not exists (
        select from sportmap.sports s
        cross join lateral jsonb_array_elements(s.game_fields) f
        cross join lateral jsonb_array_elements(f->'options') opt
        where s.id = selected.sport_id and f->>'id' = s.profile_field and opt->'id' = selected.option_value
      )
  ) then return 'invalid'; end if;

  saved := public.sportmap_save_discovery_profile(target_city, discovery_mode, target_time,
    target_style, sport_ids, area_note, nickname, introduction, sport_levels, target_cell);
  if saved <> 'saved' then return saved; end if;

  update sportmap.player_sports ps
  set preference = sport_preferences->>ps.sport_id
  where ps.user_id = actor;
  return 'saved';
end $$;
revoke all on function public.sportmap_save_discovery_profile_v2(text,text,text,text,text[],text,text,text,jsonb,text,jsonb) from public, anon, authenticated;
grant execute on function public.sportmap_save_discovery_profile_v2(text,text,text,text,text[],text,text,text,jsonb,text,jsonb) to authenticated;

create or replace function public.sportmap_my_player_details()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('display_name', p.display_name, 'bio', p.bio,
    'levels', coalesce(jsonb_object_agg(s.sport_id,s.skill_level) filter (where s.skill_level is not null), '{}'),
    'preferences', coalesce(jsonb_object_agg(s.sport_id,s.preference) filter (where s.preference is not null), '{}'))
  from sportmap.player_profiles p
  left join sportmap.player_sports s on s.user_id = p.user_id
  where p.user_id = (select auth.uid())
  group by p.user_id, p.display_name, p.bio
$$;

-- Enrich only the named cards already authorized by the base search, with its original limits.
create function public.sportmap_find_players_in_area_v2(
  country text, target_sport text, search_cell text, radius_km integer,
  target_level text default null, target_time text default null, target_style text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  result jsonb;
  cards jsonb;
begin
  result := public.sportmap_find_players_in_area(country, target_sport, search_cell,
    radius_km, target_level, target_time, target_style);
  if result->>'status' <> 'ok' then return result; end if;

  select coalesce(jsonb_agg(
    case when ps.preference is null then card
      else card || jsonb_build_object('preference', ps.preference) end
    order by ordinal), '[]'::jsonb)
  into cards
  from jsonb_array_elements(result->'players') with ordinality as visible(card, ordinal)
  left join sportmap.player_profiles p on not (card ? 'anonymous') and p.id = (card->>'id')::uuid
    and p.visible and p.disclose_profile
  left join sportmap.player_discovery_grants g on g.viewer_id = actor
    and g.target_id = p.user_id and g.sport_id = target_sport and g.expires_at > clock_timestamp()
    and g.invite_token is null
  left join sportmap.player_sports ps on ps.user_id = g.target_id and ps.sport_id = target_sport;

  return jsonb_set(result, '{players}', cards);
end $$;
revoke all on function public.sportmap_find_players_in_area_v2(text,text,text,integer,text,text,text) from public, anon, authenticated;
grant execute on function public.sportmap_find_players_in_area_v2(text,text,text,integer,text,text,text) to authenticated;
