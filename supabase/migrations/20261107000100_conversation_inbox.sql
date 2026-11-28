-- Read-only index of the viewer's conversations. Authorization is the same as the thread itself.
create function public.sportmap_my_conversations()
returns table (kind text, thread_id text, title text, preview text, latest_at timestamptz, has_unread_notice boolean)
language sql stable security definer set search_path = '' as $$
  with viewer as (select auth.uid() as id),
  game_ids as (
    select g.id from sportmap.games g join viewer a on g.host_user_id = a.id
    union
    select p.game_id from sportmap.participations p join viewer a on p.player_id = a.id
    where p.status = 'confirmed'
  ), game_threads as (
    select 'game'::text as kind, g.id as thread_id, g.title_vi as title, left(m.body, 160) as preview,
      m.sent_at as latest_at, exists (
        select from sportmap.user_notifications n
        where n.recipient_id = a.id and n.kind = 'game_message'
          and n.dedup_key = 'group:' || m.id::text and n.read_at is null
      ) as has_unread_notice
    from game_ids ids join sportmap.games g on g.id = ids.id cross join viewer a
    left join lateral (
      select msg.id, msg.body, msg.sent_at
      from sportmap.game_messages msg
      where msg.game_id = g.id and not exists (
        select from sportmap.player_invites i where i.status = 'blocked'
          and least(i.sender_id, i.recipient_id) = least(a.id, msg.sender_id)
          and greatest(i.sender_id, i.recipient_id) = greatest(a.id, msg.sender_id)
      )
      order by msg.id desc limit 1
    ) m on true
    where sportmap.can_read_game_chat(g.id, a.id)
    order by latest_at desc nulls last, g.id limit 30
  ), player_threads as (
    select 'direct'::text as kind, i.id::text as thread_id,
      coalesce(nullif(p.display_name, ''), 'Bạn chơi') || ' · ' || s.name_vi as title,
      left(m.body, 160) as preview, coalesce(m.sent_at, i.created_at) as latest_at, exists (
        select from sportmap.user_notifications n
        where n.recipient_id = a.id and n.kind = 'direct_message'
          and n.dedup_key = 'direct:' || m.id::text and n.read_at is null
      ) as has_unread_notice
    from viewer a
    join sportmap.player_invites i on a.id in (i.sender_id, i.recipient_id) and i.status = 'accepted'
    join sportmap.player_profiles p on p.user_id = case when a.id = i.sender_id then i.recipient_id else i.sender_id end
    join sportmap.sports s on s.id = i.sport_id
    left join lateral (
      select msg.id, msg.body, msg.sent_at from sportmap.player_messages msg
      where msg.invite_id = i.id order by msg.id desc limit 1
    ) m on true
    order by latest_at desc, i.id limit 30
  )
  select * from (
    select * from game_threads union all select * from player_threads
  ) conversations
  order by latest_at desc nulls last, kind, thread_id limit 30
$$;
revoke all on function public.sportmap_my_conversations() from public, anon, authenticated;
grant execute on function public.sportmap_my_conversations() to authenticated;
