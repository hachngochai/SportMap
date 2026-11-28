-- Leaving a confirmed pair returns the pair's remaining allocations together.
-- The action is explicit so the older individual withdrawal cannot dissolve a
-- pair or accidentally release its partner.
create function sportmap.active_fixed_pickleball_pairs(g sportmap.games, actor uuid)
returns setof sportmap.game_pair_requests
language sql stable set search_path='' as $$
  select r.*
  from sportmap.game_pair_requests r
  join sportmap.pickleball_pair_reviews d on d.pair_id=r.id
  join sportmap.participations p on p.game_id=r.game_id and p.player_id=actor and p.requested_at=d.approved_at
  where r.game_id=g.id and g.brief->'pickleball'->>'mode'='fixed' and r.status='approved'
    and actor in (r.inviter_id,r.partner_id) and p.status in ('confirmed','needs_reconfirmation')
$$;

create function public.sportmap_my_fixed_pickleball_pairs()
returns table(id uuid,game_id text,title text,status text,role text,schedule_revision integer,
  starts_at timestamptz,expires_at timestamptz,time_zone text,confirmed_offer boolean,waitlist_enabled boolean)
language sql stable security definer set search_path='' as $$
  select r.id,g.id,g.title_vi,r.status,case when a.id=r.partner_id then 'partner' else 'inviter' end,
    g.schedule_revision,g.starts_at,g.starts_at,c.time_zone,false,false
  from (select auth.uid() id) a
  join sportmap.participations p on p.player_id=a.id and p.status in ('confirmed','needs_reconfirmation')
  join sportmap.games g on g.id=p.game_id and g.starts_at>now() and g.status in ('open','closed')
  join lateral sportmap.active_fixed_pickleball_pairs(g,a.id) r on true
  join sportmap.venues v on v.id=g.venue_id join sportmap.cities c on c.id=v.city_id
  where public.sportmap_account_access()
  order by g.starts_at,r.created_at,r.id limit 40
$$;

alter table sportmap.user_notifications drop constraint user_notifications_kind_check;
alter table sportmap.user_notifications add constraint user_notifications_kind_check
  check (kind in ('reminder','direct_message','game_message','intent_converted','attendance','report_reviewed',
    'team_invite','team_match','pickleball_pair_released'));

create function public.sportmap_release_pickleball_pair(target_game_id text,expected_revision integer,target_id uuid)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  pair sportmap.game_pair_requests%rowtype;
  approved timestamptz;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  select * into g from sportmap.games where id=target_game_id for update;
  if not found or g.brief->'pickleball'->>'mode' is distinct from 'fixed' then return 'unavailable'; end if;
  select * into pair from sportmap.game_pair_requests r where r.id=target_id and r.game_id=g.id;
  if not found or actor not in (pair.inviter_id,pair.partner_id) then return 'forbidden'; end if;
  select approved_at into approved from sportmap.pickleball_pair_reviews r where r.pair_id=pair.id;
  if approved is null then return 'unavailable'; end if;
  if pair.status='cancelled' then return 'cancelled'; end if;
  if g.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  if g.status not in ('open','closed') or g.starts_at<=clock_timestamp()
    or not exists(select from sportmap.active_fixed_pickleball_pairs(g,actor) p where p.id=pair.id) then
    return 'unavailable';
  end if;
  update sportmap.game_pair_requests set status='cancelled' where id=pair.id;
  update sportmap.participations set status='withdrawn',offer_expires_at=null
    where game_id=g.id and player_id in (pair.inviter_id,pair.partner_id) and requested_at=approved
      and status in ('confirmed','needs_reconfirmation');
  if sportmap.inbox_enabled(g.venue_id) is true then
    insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
    select recipient,'pickleball_pair_released','/games/'||g.id,'pair-released:'||pair.id
    from unnest(array[pair.inviter_id,pair.partner_id,g.host_user_id]) recipient where recipient<>actor
    on conflict do nothing;
  end if;
  perform sportmap.advance_waitlist(g.id);
  return 'cancelled';
end
$$;

alter function public.sportmap_withdraw_slot(text,integer) set schema sportmap;
alter function sportmap.sportmap_withdraw_slot(text,integer) rename to withdraw_individual_slot;
revoke all on function sportmap.withdraw_individual_slot(text,integer) from public,anon,authenticated,sportmap_discovery_reader;

create function public.sportmap_withdraw_slot(target_game_id text,expected_revision integer default 0)
returns text language plpgsql security definer set search_path='' as $$
declare g sportmap.games%rowtype;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  select * into g from sportmap.games where id=target_game_id and brief->'pickleball'->>'mode'='fixed' for update;
  if found and g.status in ('open','closed') and g.starts_at>clock_timestamp()
    and g.schedule_revision=expected_revision and exists(select from sportmap.active_fixed_pickleball_pairs(g,auth.uid())) then
    return 'pair_release_required';
  end if;
  return sportmap.withdraw_individual_slot(target_game_id,expected_revision);
end
$$;

revoke all on function sportmap.active_fixed_pickleball_pairs(sportmap.games,uuid),
  public.sportmap_release_pickleball_pair(text,integer,uuid),public.sportmap_my_fixed_pickleball_pairs(),
  public.sportmap_withdraw_slot(text,integer) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_release_pickleball_pair(text,integer,uuid),
  public.sportmap_my_fixed_pickleball_pairs(),public.sportmap_withdraw_slot(text,integer) to authenticated;
notify pgrst,'reload schema';
