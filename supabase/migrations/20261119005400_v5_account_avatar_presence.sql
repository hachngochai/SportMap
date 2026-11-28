create function public.sportmap_my_player_details_v5()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(public.sportmap_my_player_details(),
    '{"display_name":"","bio":"","levels":{},"preferences":{}}'::jsonb)
    || jsonb_build_object('has_avatar', public.sportmap_avatar_current(actor.id) is not null)
  from (select auth.uid() as id) actor
  where actor.id is not null
$$;

revoke all on function public.sportmap_my_player_details_v5() from public, anon, authenticated, sportmap_discovery_reader;
grant execute on function public.sportmap_my_player_details_v5() to authenticated;
notify pgrst,'reload schema';
