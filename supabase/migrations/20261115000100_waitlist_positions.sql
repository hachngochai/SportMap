-- Read only: expose the caller's place within the existing queue, without
-- changing allocation, holds, expiry or the individual-before-pair priority.
create function public.sportmap_my_waitlist_positions()
returns table(game_id text, pair_id uuid, "position" bigint, recruitment_position text)
language sql stable security definer set search_path = '' as $$
  with individual as (
    select p.game_id,p.player_id,p.recruitment_position,
      row_number() over (partition by p.game_id,
        case when g.goalkeeper_slots is not null then p.recruitment_position end
        order by p.requested_at,p.player_id) as place
    from sportmap.participations p join sportmap.games g on g.id=p.game_id
    where p.status='waitlisted' and g.status='open' and g.starts_at>now()
      and sportmap.waitlist_enabled(g.venue_id)
      and exists (select from sportmap.participations mine where mine.game_id=g.id
        and mine.player_id=(select auth.uid()) and mine.status='waitlisted')
  ), pairs as (
    select r.game_id,r.id,r.inviter_id,r.partner_id,
      row_number() over (partition by r.game_id order by r.queued_at,r.id) as place
    from sportmap.game_pair_requests r join sportmap.games g on g.id=r.game_id
    where r.status='queued' and r.expires_at>now() and r.revision=g.schedule_revision
      and g.status='open' and g.starts_at>now() and g.host_user_id is not null
      and sportmap.waitlist_enabled(g.venue_id) and sportmap.pair_game_enabled(g)
      and sportmap.pair_waitlist_eligible(r)
      and exists (select from sportmap.game_pair_requests mine where mine.game_id=g.id
        and (select auth.uid()) in (mine.inviter_id,mine.partner_id) and mine.status='queued')
  )
  select i.game_id,null::uuid,i.place,i.recruitment_position from individual i
    where i.player_id=(select auth.uid())
  union all
  select p.game_id,p.id,p.place,null::text from pairs p
    where (select auth.uid()) in (p.inviter_id,p.partner_id)
$$;
revoke all on function public.sportmap_my_waitlist_positions() from public,anon,authenticated;
grant execute on function public.sportmap_my_waitlist_positions() to authenticated;
