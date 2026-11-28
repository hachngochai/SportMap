create function sportmap.visible_slot_status(
  slot_status text, game_status text, starts_at timestamptz, hold_until timestamptz, at_time timestamptz
) returns text language sql immutable set search_path='' as $$
  select case
    when game_status = 'cancelled' and slot_status in (
      'pending','confirmed','waitlisted','offered','expired','needs_reconfirmation','schedule_changed'
    ) then 'cancelled'
    when slot_status = 'waitlisted' and starts_at <= at_time then 'expired'
    when slot_status in ('offered','needs_reconfirmation') and hold_until <= at_time then 'expired'
    else slot_status
  end
$$;

create or replace function public.sportmap_my_slots()
returns table (game_id text, title text, starts_at timestamptz, status text, schedule_revision integer,
               venue text, time_zone text, reconfirm_by timestamptz)
language sql stable security definer set search_path='' as $$
  select g.id,g.title_vi,g.starts_at,
    sportmap.visible_slot_status(p.status,g.status,g.starts_at,p.offer_expires_at,now()),
    g.schedule_revision,case when v.is_public then v.name end,c.time_zone,
    case when p.status = 'needs_reconfirmation' then p.offer_expires_at end
  from sportmap.participations p join sportmap.games g on g.id=p.game_id
  join sportmap.venues v on v.id=g.venue_id join sportmap.cities c on c.id=v.city_id
  where p.player_id=(select auth.uid())
  order by (g.starts_at>now() and p.status in (
    'offered','waitlisted','confirmed','pending','needs_reconfirmation','schedule_changed'
  )) desc,g.starts_at desc,g.id
  limit 50
$$;

create function public.sportmap_game_view_context_v5(target_game text, include_cover boolean default false)
returns jsonb language sql stable security definer set search_path='' as $$
  with view as materialized (select public.sportmap_game_view_context(target_game,include_cover) as data)
  select view.data || jsonb_build_object('mySlot', (
    select sportmap.visible_slot_status(p.status,g.status,g.starts_at,p.offer_expires_at,now())
    from sportmap.participations p join sportmap.games g on g.id=p.game_id
    where p.game_id=target_game and p.player_id=(select auth.uid())
  )) from view where view.data is not null
$$;

revoke all on function sportmap.visible_slot_status(text,text,timestamptz,timestamptz,timestamptz),
  public.sportmap_game_view_context_v5(text,boolean) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_game_view_context_v5(text,boolean) to authenticated;
notify pgrst,'reload schema';
