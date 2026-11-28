-- Additive cursor APIs: keep the existing bounded inbox RPCs for older clients.
create function public.sportmap_game_inbox_page(before_event bigint default null)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with candidates as materialized (
    select e.id, case when v.is_public then g.id end as game_id, g.title_vi as title,
      e.kind, e.occurred_at, c.time_zone, i.read_at is not null as is_read
    from sportmap.game_inbox i
    join sportmap.game_events e on e.id = i.event_id
    join sportmap.games g on g.id = e.game_id
    join sportmap.venues v on v.id = g.venue_id
    join sportmap.cities c on c.id = v.city_id
    where i.recipient_id = (select auth.uid())
      and (before_event is null or (before_event > 0 and i.event_id < before_event))
    order by i.event_id desc limit 51
  ), page as (select * from candidates order by id desc limit 50)
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object(
      'event_id', id::text, 'game_id', game_id, 'title', title, 'kind', kind,
      'occurred_at', occurred_at, 'time_zone', time_zone, 'is_read', is_read
    ) order by id desc) from page), '[]'::jsonb),
    'older', case when (select count(*) from candidates) > 50
      then (select min(id)::text from page) end
  );
$$;

create function public.sportmap_notifications_page(before_notice bigint default null)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with candidates as materialized (
    select n.id, n.kind, n.target_path, n.created_at, n.read_at is not null as is_read
    from sportmap.user_notifications n
    where n.recipient_id = (select auth.uid())
      and (before_notice is null or (before_notice > 0 and n.id < before_notice))
    order by n.id desc limit 51
  ), page as (select * from candidates order by id desc limit 50)
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id::text, 'kind', kind, 'target_path', target_path,
      'created_at', created_at, 'is_read', is_read
    ) order by id desc) from page), '[]'::jsonb),
    'older', case when (select count(*) from candidates) > 50
      then (select min(id)::text from page) end
  );
$$;

revoke all on function public.sportmap_game_inbox_page(bigint) from public, anon, authenticated;
revoke all on function public.sportmap_notifications_page(bigint) from public, anon, authenticated;
grant execute on function public.sportmap_game_inbox_page(bigint) to authenticated;
grant execute on function public.sportmap_notifications_page(bigint) to authenticated;
