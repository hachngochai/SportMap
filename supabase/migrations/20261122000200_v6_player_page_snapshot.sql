-- Reuse the existing owner-only RPCs in one PostgREST request. The caller's
-- role and JWT stay in force, and the response excludes the private area note.
create function public.sportmap_my_player_page(country text, include_aa boolean)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'profile', (
      select jsonb_build_object('city_id', p.city_id, 'visible', p.visible, 'play_time', p.play_time,
                                'play_style', p.play_style, 'sports', p.sports)
      from public.sportmap_my_player_profile() p
    ),
    'invites', coalesce((
      select jsonb_agg(to_jsonb(i) - 'ordinality' order by i.ordinality)
      from public.sportmap_my_player_invites_v2() with ordinality i
    ), '[]'::jsonb),
    'area', public.sportmap_my_play_area(),
    'radar', public.sportmap_my_ready_radar(country),
    'mode', public.sportmap_my_discovery_mode(),
    'assessments', case when include_aa then public.sportmap_my_sport_domains() end,
    'availability', case when include_aa then public.sportmap_my_availability() end
  )
  where public.sportmap_account_access()
$$;

revoke all on function public.sportmap_my_player_page(text, boolean) from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_my_player_page(text, boolean) to authenticated;
notify pgrst, 'reload schema';
