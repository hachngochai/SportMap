-- Serve lightweight, viewer-scoped data for the header and profile detail.
-- Keep profile visibility and the public field projection in the AA RPC.
create function public.sportmap_my_web_shell(include_avatar boolean, include_preferences boolean)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'displayName', coalesce((select p.display_name from sportmap.player_profiles p where p.user_id=auth.uid()), ''),
    'hasAvatar', case when include_avatar then public.sportmap_avatar_current(auth.uid()) is not null else false end,
    'admin', public.sportmap_is_admin(),
    'moderator', public.sportmap_is_moderator(),
    'preferences', case when include_preferences then public.sportmap_v6_my_preferences() end
  )
  where public.sportmap_account_access()
$$;

create function public.sportmap_player_profile_page(target_profile uuid, country text, include_onboarding boolean)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  capability jsonb;
  profile jsonb;
  labels jsonb;
  contact_sports text[];
  can_onboard boolean := false;
begin
  -- PostgREST verifies the JWT. Check that its session is still active before
  -- resolving a profile, even while a revoked token is within its JWT lifetime.
  if not sportmap.v6_live_session() then
    return jsonb_build_object('status', case when public.sportmap_account_access() then 'forbidden' else 'restricted' end);
  end if;
  if not exists(select from sportmap.countries c where c.code=country and c.player_discovery_enabled) then
    return null;
  end if;

  capability := public.sportmap_aa_capability();
  if not coalesce(capability @> '{"version":1,"domainVersion":1,"timeVersion":1,"ready":true}'::jsonb, false) then
    return jsonb_build_object('status','not_ready');
  end if;

  profile := public.sportmap_public_player_profile(target_profile);
  if profile is null then return null; end if;

  select
    coalesce(jsonb_agg(jsonb_build_object('id',s.id, 'name',jsonb_build_object('vi',s.name_vi,'en',s.name_en),
      'profileField',(select f from jsonb_array_elements(s.game_fields) f where f->>'id'=s.profile_field limit 1)) order by s.id), '[]'::jsonb),
    coalesce(array_agg(s.id order by s.id) filter(where own.sport_id is not null), '{}'::text[])
  into labels, contact_sports
  from jsonb_array_elements(profile->'sports') item
  join sportmap.sports s on s.id=item->>'id'
  left join sportmap.player_profiles mine on mine.user_id=auth.uid() and mine.visible and mine.play_cell is not null
  left join sportmap.player_sports own on own.user_id=mine.user_id and own.sport_id=s.id;

  if include_onboarding and not exists(select from sportmap.player_profiles p where p.user_id=auth.uid()) then
    can_onboard := (public.sportmap_v6_my_onboarding()->>'version'='1') is true;
  end if;

  return jsonb_build_object('status','ok','profile',profile-'trust','labels',labels,
    'contactSports',contact_sports,'canOnboard',can_onboard);
end $$;

revoke all on function public.sportmap_my_web_shell(boolean, boolean),
  public.sportmap_player_profile_page(uuid, text, boolean)
  from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_my_web_shell(boolean, boolean),
  public.sportmap_player_profile_page(uuid, text, boolean) to authenticated;
notify pgrst, 'reload schema';
