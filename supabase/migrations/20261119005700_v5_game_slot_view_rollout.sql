create or replace function public.sportmap_game_view_context_v5(target_game text, include_cover boolean default false)
returns jsonb language sql stable security definer set search_path='' as $$
  with game_context as materialized (
    select public.sportmap_game_view_context(target_game,include_cover) as data
  )
  select game_context.data || jsonb_build_object('mySlot', (
    select sportmap.visible_slot_status(p.status,g.status,g.starts_at,p.offer_expires_at,now())
    from sportmap.participations p join sportmap.games g on g.id=p.game_id
    join sportmap.venues v on v.id=g.venue_id join sportmap.cities c on c.id=v.city_id
    where p.game_id=target_game and p.player_id=(select auth.uid())
      and sportmap.session_location_capability(c.country_code)=1
  )) from game_context where game_context.data is not null
$$;
