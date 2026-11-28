create or replace function sportmap.reconfirm_slot_without_billiards(target_game_id text,expected_revision integer)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  pair sportmap.game_pair_requests%rowtype;
  terms sportmap.pickleball_pair_reconfirmations%rowtype;
  approval timestamptz;
  held integer;
  waiting integer;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  select * into g from sportmap.games where id=target_game_id and brief->'pickleball'->>'mode'='fixed' for update;
  if not found or g.status<>'open' or g.starts_at<=clock_timestamp() then
    return sportmap.reconfirm_individual_slot(target_game_id,expected_revision);
  end if;
  if g.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  select * into pair from sportmap.active_fixed_pickleball_pairs(g,actor);
  if not found then return sportmap.reconfirm_individual_slot(target_game_id,expected_revision); end if;
  if not sportmap.pair_game_enabled(g) then return 'unavailable'; end if;

  perform sportmap.advance_waitlist(g.id);
  select d.approved_at into strict approval from sportmap.pickleball_pair_reviews d where d.pair_id=pair.id;
  select count(*),count(*) filter(where p.status='needs_reconfirmation') into held,waiting
    from sportmap.participations p
    where p.game_id=g.id and p.requested_at=approval and p.player_id in (pair.inviter_id,pair.partner_id)
      and p.status in ('confirmed','needs_reconfirmation');
  -- A revision requires a fresh joint decision. Expire only the original allocations
  -- if eligibility was lost while awaiting agreement, and retain the prior approval.
  if held<>2 or (waiting>0 and not sportmap.game_pair_can_register(g.host_user_id,pair.inviter_id,pair.partner_id)) then
    update sportmap.participations p set status='expired',offer_expires_at=null
      where p.game_id=g.id and p.requested_at=approval and p.player_id in (pair.inviter_id,pair.partner_id)
        and p.status in ('confirmed','needs_reconfirmation');
    perform sportmap.advance_waitlist(g.id);
    return 'expired';
  end if;
  if waiting=0 then return 'confirmed'; end if;

  insert into sportmap.pickleball_pair_reconfirmations as r values(pair.id,g.schedule_revision,actor=pair.inviter_id,actor=pair.partner_id)
    on conflict(pair_id,revision) do update set inviter_confirmed=r.inviter_confirmed or excluded.inviter_confirmed,
      partner_confirmed=r.partner_confirmed or excluded.partner_confirmed
    returning * into terms;
  if not(terms.inviter_confirmed and terms.partner_confirmed) then return 'pair_confirmed_waiting'; end if;
  update sportmap.participations p set status='confirmed',offer_expires_at=null
    where p.game_id=g.id and p.requested_at=approval and p.player_id in (pair.inviter_id,pair.partner_id)
      and p.status='needs_reconfirmation';
  return 'confirmed';
end
$$;
