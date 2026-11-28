-- Bounded keyset history. Reapply current authorization and block filters for every page.
create function public.sportmap_game_thread_page(target_game_id text, before_message bigint)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'title',g.title_vi, 'time_zone',c.time_zone,
    'can_send',g.status in ('open','closed') and g.starts_at > now() - interval '1 day',
    'page', (
      select jsonb_build_object('messages', coalesce(jsonb_agg(jsonb_build_object(
        'id',m.id::text, 'mine',m.sender_id = a.id,
        'alias',case when m.sender_id = g.host_user_id then 'Chủ kèo'
          else 'Bạn chơi ' || upper(left(md5(m.sender_id::text || g.id),6)) end,
        'text',m.body, 'sent_at',m.sent_at
      ) order by m.id) filter (where m.ordinal <= 50),'[]'::jsonb),
        'older', case when count(*) > 50 then (min(m.id) filter (where m.ordinal <= 50))::text end)
      from (
        select msg.*, row_number() over (order by msg.id desc) as ordinal from sportmap.game_messages msg
        where msg.game_id = g.id and (before_message is null or msg.id < before_message)
          and not exists (
          select from sportmap.player_invites i where i.status = 'blocked'
            and least(i.sender_id,i.recipient_id) = least(a.id,msg.sender_id)
            and greatest(i.sender_id,i.recipient_id) = greatest(a.id,msg.sender_id)
        )
        order by msg.id desc limit 51
      ) m
    )
  )
  from (select auth.uid() as id) a
  join sportmap.games g on g.id = target_game_id
  join sportmap.venues v on v.id = g.venue_id
  join sportmap.cities c on c.id = v.city_id
  where sportmap.can_read_game_chat(g.id,a.id)
$$;

create function public.sportmap_player_thread_page(target_invite uuid, before_message bigint)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('alias', coalesce(nullif(p.display_name,''),'Bạn chơi ' || upper(left(p.id::text,6))),
    'page', (
      select jsonb_build_object('messages', coalesce(jsonb_agg(jsonb_build_object(
        'id',m.id::text,'mine',m.sender_id = a.id,'text',m.body
      ) order by m.id) filter (where m.ordinal <= 50),'[]'::jsonb),
        'older', case when count(*) > 50 then (min(m.id) filter (where m.ordinal <= 50))::text end)
      from (
        select msg.*, row_number() over (order by msg.id desc) as ordinal
        from sportmap.player_messages msg
        where msg.invite_id = i.id and (before_message is null or msg.id < before_message)
        order by msg.id desc limit 51
      ) m
    ))
  from (select auth.uid() as id) a
  join sportmap.player_invites i on i.id = target_invite and i.status = 'accepted'
    and a.id in (i.sender_id,i.recipient_id)
  join sportmap.player_profiles p on p.user_id = case when a.id = i.sender_id then i.recipient_id else i.sender_id end
$$;

revoke all on function public.sportmap_game_thread_page(text,bigint),
  public.sportmap_player_thread_page(uuid,bigint) from public,anon,authenticated;
grant execute on function public.sportmap_game_thread_page(text,bigint),
  public.sportmap_player_thread_page(uuid,bigint) to authenticated;
