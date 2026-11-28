alter table sportmap.avatar_uploads
  add column share_in_finder boolean not null default false check (media_slot = 0 or not share_in_finder);

create function public.sportmap_my_avatar_sharing()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'request_id', a.request_id,
    'shared', a.share_in_finder,
    'can_enable', coalesce(p.visible and p.disclose_profile and not p.is_demo and p.play_cell is not null, false)
  )
  from sportmap.avatar_uploads a left join sportmap.player_profiles p on p.user_id = a.owner_id
  where a.owner_id = (select auth.uid()) and a.media_slot = 0 and a.state = 'active'
$$;

create function public.sportmap_set_avatar_sharing(expected_request uuid, enable boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or expected_request is null or enable is null then return 'unavailable'; end if;
  if enable then
    perform from sportmap.player_profiles p where p.user_id = actor
      and p.visible and p.disclose_profile and not p.is_demo and p.play_cell is not null for share;
    if not found then return 'unavailable'; end if;
  end if;
  update sportmap.avatar_uploads a set share_in_finder = enable
  where a.owner_id = actor and a.media_slot = 0 and a.state = 'active' and a.request_id = expected_request;
  return case when found then 'saved' else 'stale' end;
end $$;

create function sportmap.revoke_avatar_sharing()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update sportmap.avatar_uploads a set share_in_finder = false
  where a.owner_id = new.user_id and a.media_slot = 0 and a.state = 'active' and a.share_in_finder;
  return null;
end $$;
create trigger revoke_avatar_sharing after update of visible, disclose_profile on sportmap.player_profiles
  for each row when ((old.visible and old.disclose_profile) and (not new.visible or not new.disclose_profile))
  execute function sportmap.revoke_avatar_sharing();

-- A named result grants access for its own viewer, sport and filters. Check
-- the current group size as well as the individual profile before sending bytes.
create function public.sportmap_avatar_finder_current(actor uuid, target_profile uuid, target_sport text)
returns uuid language sql stable security definer set search_path = '' as $$
  select a.object_id
  from sportmap.player_profiles p
  join sportmap.avatar_uploads a on a.owner_id = p.user_id and a.media_slot = 0
    and a.state = 'active' and a.share_in_finder
  join sportmap.player_discovery_grants g on g.target_id = p.user_id and g.viewer_id = actor
    and g.sport_id = target_sport and g.invite_token is null and g.expires_at > clock_timestamp()
  join sportmap.cities c on c.id = p.city_id
  join sportmap.countries co on co.code = c.country_code and co.player_discovery_enabled
  join sportmap.player_sports ps on ps.user_id = p.user_id and ps.sport_id = g.sport_id
  where p.id = target_profile and p.visible and p.disclose_profile and not p.is_demo and p.play_cell is not null
    and (g.filter_level is null or ps.skill_level = g.filter_level)
    and (g.filter_time is null or p.play_time in ('flexible',g.filter_time))
    and (g.filter_style is null or p.play_style = g.filter_style)
    and not exists (
      select from sportmap.player_invites i where i.status = 'blocked'
        and least(i.sender_id,i.recipient_id) = least(actor,p.user_id)
        and greatest(i.sender_id,i.recipient_id) = greatest(actor,p.user_id)
    )
    and (
      select count(*) from sportmap.player_profiles other
      join sportmap.player_sports os on os.user_id = other.user_id and os.sport_id = g.sport_id
      join sportmap.cities oc on oc.id = other.city_id and oc.country_code = c.country_code
      where other.play_cell = p.play_cell and other.visible and other.disclose_profile and other.user_id <> actor
        and (g.filter_level is null or os.skill_level = g.filter_level)
        and (g.filter_time is null or other.play_time in ('flexible',g.filter_time))
        and (g.filter_style is null or other.play_style = g.filter_style)
        and not exists (
          select from sportmap.player_invites i where i.status = 'blocked'
            and least(i.sender_id,i.recipient_id) = least(actor,other.user_id)
            and greatest(i.sender_id,i.recipient_id) = greatest(actor,other.user_id)
        )
    ) >= co.player_min_group
$$;

-- Keep the existing RPC response unchanged for clients without the feature.
create function public.sportmap_find_players_with_avatars(
  country text, target_sport text, search_cell text, radius_km integer,
  target_level text default null, target_time text default null, target_style text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  result jsonb;
  cards jsonb;
begin
  result := public.sportmap_find_players_in_area_v2(country, target_sport, search_cell,
    radius_km, target_level, target_time, target_style);
  if result->>'status' <> 'ok' then return result; end if;
  select coalesce(jsonb_agg(case
    when not (card ? 'anonymous') and public.sportmap_avatar_finder_current(actor, (card->>'id')::uuid, target_sport) is not null
    then card || jsonb_build_object('has_avatar',true)
    else card end order by ordinal), '[]'::jsonb)
  into cards from jsonb_array_elements(result->'players') with ordinality as visible(card, ordinal);
  return jsonb_set(result, '{players}', cards);
end $$;

revoke all on function public.sportmap_my_avatar_sharing(), public.sportmap_set_avatar_sharing(uuid,boolean),
  public.sportmap_avatar_finder_current(uuid,uuid,text), sportmap.revoke_avatar_sharing(),
  public.sportmap_find_players_with_avatars(text,text,text,integer,text,text,text)
  from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_my_avatar_sharing(), public.sportmap_set_avatar_sharing(uuid,boolean),
  public.sportmap_find_players_with_avatars(text,text,text,integer,text,text,text) to authenticated;
grant execute on function public.sportmap_avatar_finder_current(uuid,uuid,text) to service_role;
