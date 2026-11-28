-- Consolidate multi-RPC Server Component reads into single PostgREST snapshots
-- for Free-tier Cloudflare Workers (10 ms CPU budget) and Supabase Free.
-- All functions stay SECURITY INVOKER so caller roles, RLS and JWT claims apply
-- unchanged, and each is gated by public.sportmap_account_access().

create function public.sportmap_my_games_snapshot(
  include_core boolean default false,
  include_session_plans boolean default false
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  mine_rows jsonb;
  hosted_rows jsonb;
  game_rows jsonb;
  offer_rows jsonb;
  position_rows jsonb;
  pair_rows jsonb;
  rating_reviews jsonb := null;
  billiards_reconfirmations jsonb := null;
  activity_groups jsonb := null;
  host_activity_groups jsonb := null;
  host_cycling_entries jsonb := null;
begin
  if not public.sportmap_account_access() then
    return null;
  end if;

  select coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' order by r.ordinality), '[]'::jsonb)
    into mine_rows
    from public.sportmap_my_slots() with ordinality r;

  select coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' order by r.ordinality), '[]'::jsonb)
    into hosted_rows
    from public.sportmap_host_queue_v2() with ordinality r;

  select coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' order by r.ordinality), '[]'::jsonb)
    into game_rows
    from public.sportmap_hosted_games() with ordinality r;

  select coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' order by r.ordinality), '[]'::jsonb)
    into offer_rows
    from public.sportmap_my_waitlist_offers() with ordinality r;

  select coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' order by r.ordinality), '[]'::jsonb)
    into position_rows
    from public.sportmap_my_waitlist_positions() with ordinality r;

  if include_core and include_session_plans then
    select coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' order by r.ordinality), '[]'::jsonb)
      into pair_rows
      from public.sportmap_my_game_pairs_v3() with ordinality r;
  elsif include_core then
    select coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' order by r.ordinality), '[]'::jsonb)
      into pair_rows
      from public.sportmap_my_game_pairs_v2() with ordinality r;
  else
    pair_rows := '[]'::jsonb;
  end if;

  if include_session_plans then
    if exists (
      select from jsonb_array_elements(pair_rows) p
      where p->>'role' = 'host' and p->>'status' = 'pending'
    ) then
      select coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' order by r.ordinality), '[]'::jsonb)
        into rating_reviews
        from public.sportmap_pickleball_pair_reviews() with ordinality r;
    end if;

    if exists (
      select from jsonb_array_elements(mine_rows) m
      where m->>'status' = 'needs_reconfirmation'
    ) then
      billiards_reconfirmations := public.sportmap_my_billiards_reconfirmations();
    end if;

    if exists (
      select from jsonb_array_elements(mine_rows) m
      where m->>'status' in ('pending', 'confirmed', 'offered', 'waitlisted', 'needs_reconfirmation')
    ) then
      activity_groups := public.sportmap_my_activity_groups();
    end if;

    if exists (
      select from jsonb_array_elements(hosted_rows) h
      where h->>'status' = 'pending'
    ) then
      host_activity_groups := public.sportmap_host_activity_groups();
    end if;

    if exists (
      select from jsonb_array_elements(game_rows) g
      where (g->>'starts_at')::timestamptz > now() and g->>'state' <> 'cancelled'
    ) then
      host_cycling_entries := public.sportmap_host_cycling_entries();
    end if;
  end if;

  return jsonb_build_object(
    'mine', mine_rows,
    'hosted', hosted_rows,
    'games', game_rows,
    'offers', offer_rows,
    'positions', position_rows,
    'pairs', pair_rows,
    'ratingReviews', rating_reviews,
    'billiardsReconfirmations', billiards_reconfirmations,
    'activityGroups', activity_groups,
    'hostActivityGroups', host_activity_groups,
    'hostCyclingEntries', host_cycling_entries
  );
end;
$$;

create function public.sportmap_my_account_snapshot(
  include_profile boolean default true,
  include_details boolean default false,
  include_avatar boolean default false,
  include_avatar_sharing boolean default false,
  include_core boolean default false,
  include_aa boolean default false,
  include_area boolean default false
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'profile', case when include_profile then (
      select to_jsonb(p) from public.sportmap_my_player_profile() p limit 1
    ) end,
    'details', case
      when include_avatar then public.sportmap_my_player_details_v5()
      when include_details then public.sportmap_my_player_details()
    end,
    'mode', case when include_profile then public.sportmap_my_discovery_mode() end,
    'area', case when include_area then public.sportmap_my_play_area() end,
    'sharing', case when include_avatar_sharing then public.sportmap_my_avatar_sharing() end,
    'trust', case when include_core then public.sportmap_my_trust() end,
    'availability', case when include_aa then public.sportmap_my_availability() end,
    'domains', case when include_profile and include_aa then public.sportmap_my_sport_domains() end
  )
  where public.sportmap_account_access()
$$;

create function public.sportmap_my_inbox_snapshot(
  before_event bigint default null,
  before_notice bigint default null,
  include_feedback boolean default false
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  game_page jsonb;
  has_waitlist_offer boolean;
begin
  if not public.sportmap_account_access() then
    return null;
  end if;

  game_page := public.sportmap_game_inbox_page(before_event);
  has_waitlist_offer := exists (
    select from jsonb_array_elements(coalesce(game_page->'items', '[]'::jsonb)) item
    where item->>'kind' = 'WaitlistOffered'
  );

  return jsonb_build_object(
    'gamePage', game_page,
    'updates', public.sportmap_notifications_page(before_notice),
    'conversations', coalesce((
      select jsonb_agg(to_jsonb(c) - 'ordinality' order by c.ordinality)
      from public.sportmap_my_conversations() with ordinality c
    ), '[]'::jsonb),
    'feedback', case when include_feedback then public.sportmap_v6_latest_feedback_update() end,
    'waitlistOffers', case when has_waitlist_offer then coalesce((
      select jsonb_agg(to_jsonb(o) - 'ordinality' order by o.ordinality)
      from public.sportmap_my_waitlist_offers() with ordinality o
    ), '[]'::jsonb) end,
    'waitlistPairs', case when has_waitlist_offer then coalesce((
      select jsonb_agg(to_jsonb(p) - 'ordinality' order by p.ordinality)
      from public.sportmap_my_game_pairs_v2() with ordinality p
    ), '[]'::jsonb) end
  );
end;
$$;

revoke all on function public.sportmap_my_games_snapshot(boolean, boolean) from public, anon, authenticated, sportmap_discovery_reader;
revoke all on function public.sportmap_my_account_snapshot(boolean, boolean, boolean, boolean, boolean, boolean, boolean) from public, anon, authenticated, sportmap_discovery_reader;
revoke all on function public.sportmap_my_inbox_snapshot(bigint, bigint, boolean) from public, anon, authenticated, sportmap_discovery_reader;

grant execute on function public.sportmap_my_games_snapshot(boolean, boolean) to authenticated;
grant execute on function public.sportmap_my_account_snapshot(boolean, boolean, boolean, boolean, boolean, boolean, boolean) to authenticated;
grant execute on function public.sportmap_my_inbox_snapshot(bigint, bigint, boolean) to authenticated;

notify pgrst, 'reload schema';
