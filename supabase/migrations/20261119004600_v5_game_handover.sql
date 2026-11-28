create table sportmap.game_ownership_offers (
  id uuid primary key,
  game_id text not null references sportmap.games on delete cascade,
  sender_id uuid references auth.users on delete set null,
  recipient_id uuid references auth.users on delete set null,
  revision integer not null check(revision>=0),
  state text not null check(state in ('pending','accepted','declined','withdrawn')),
  offered_at timestamptz not null,
  expires_at timestamptz not null check(expires_at>offered_at),
  answered_at timestamptz,
  check(sender_id<>recipient_id),
  check((state='pending')=(answered_at is null))
);
create unique index one_game_ownership_offer on sportmap.game_ownership_offers(game_id) where state='pending';
alter table sportmap.game_ownership_offers enable row level security;
revoke all on sportmap.game_ownership_offers from public,anon,authenticated,sportmap_discovery_reader;

alter table sportmap.user_notifications drop constraint user_notifications_kind_check;
alter table sportmap.user_notifications add constraint user_notifications_kind_check
  check(kind in ('reminder','direct_message','game_message','intent_converted','attendance','report_reviewed',
    'team_invite','team_match','pickleball_pair_released','activity_left_early','cycling_review_requested','cycling_review_decided',
    'session_expense_changed','session_expense_disputed','group_schedule_changed','group_occurrence_published',
    'group_ownership_offered','group_ownership_accepted','group_ownership_closed','group_owner_deleted',
    'game_ownership_offered','game_ownership_changed','game_ownership_closed'));

create function sportmap.game_handover_available(g sportmap.games,tick timestamptz)
returns boolean language sql stable set search_path='' as $$
  select g.host_user_id is not null and g.status in ('open','closed') and g.starts_at>tick
    and sportmap.guest_seats_enabled(g) and not exists(select from sportmap.account_restrictions r where r.user_id=g.host_user_id)
$$;

create function sportmap.game_handover_candidate(g sportmap.games,member uuid)
returns boolean language sql stable set search_path='' as $$
  select member is not null and member<>g.host_user_id and not sportmap.group_blocked(g.host_user_id,member)
    and exists(select from sportmap.participations p where p.game_id=g.id and p.player_id=member and p.status='confirmed')
    and not exists(select from sportmap.account_restrictions r where r.user_id=member)
    and not exists(select from sportmap.game_pair_requests r where r.game_id=g.id and r.status='approved'
      and member in (r.inviter_id,r.partner_id) and exists(select from sportmap.participations p
        where p.game_id=g.id and p.player_id=case when r.inviter_id=member then r.partner_id else r.inviter_id end
          and p.status in ('confirmed','needs_reconfirmation')))
    and not exists(select from sportmap.participations p where p.game_id=g.id and p.player_id<>member
      and p.status in ('confirmed','offered','needs_reconfirmation','waitlisted','pending') and sportmap.group_blocked(member,p.player_id))
$$;

create function public.sportmap_game_handover(target_game text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('title',g.title_vi,'revision',g.schedule_revision,'timeZone',c.time_zone,
    'canOffer',g.host_user_id=auth.uid() and sportmap.game_handover_available(g,now()),
    'candidates',case when g.host_user_id=auth.uid() and sportmap.game_handover_available(g,now()) then
      (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'alias',coalesce(
        nullif(f.display_name,''),'Người chơi '||p.number)) order by p.number),'[]'::jsonb)
       from (select z.player_id id,row_number() over(order by z.requested_at,z.player_id) number from sportmap.participations z
         where z.game_id=g.id and sportmap.game_handover_candidate(g,z.player_id)) p
       left join sportmap.player_profiles f on f.user_id=p.id and sportmap.aa_public_recipient(auth.uid(),f.id)=p.id)
      else '[]'::jsonb end,
    'offer',(select jsonb_build_object('id',o.id,'incoming',o.recipient_id=auth.uid(),'expiresAt',o.expires_at)
      from sportmap.game_ownership_offers o where o.game_id=g.id and o.state='pending' and o.expires_at>now()
        and o.revision=g.schedule_revision and o.sender_id=g.host_user_id and auth.uid() in (o.sender_id,o.recipient_id)
        and sportmap.game_handover_available(g,now()) and sportmap.game_handover_candidate(g,o.recipient_id)))
  from sportmap.games g join sportmap.venues v on v.id=g.venue_id join sportmap.cities c on c.id=v.city_id
  where g.id=target_game and public.sportmap_account_access() and sportmap.guest_seats_enabled(g)
    and (g.host_user_id=auth.uid() or exists(select from sportmap.game_ownership_offers o
      where o.game_id=g.id and auth.uid() in (o.sender_id,o.recipient_id) and o.expires_at>now()
        and (o.sender_id is null or not sportmap.group_blocked(auth.uid(),o.sender_id))
        and (g.host_user_id is null or not sportmap.group_blocked(auth.uid(),g.host_user_id))))
$$;

create function public.sportmap_manage_game_handover(target_game text,expected_revision integer,offer_key uuid,operation text,member_key uuid)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  offer sportmap.game_ownership_offers%rowtype;
  capacity sportmap.session_capacity%rowtype;
  total integer;
  tick timestamptz;
  path text:='/games/'||target_game||'/handover';
  other uuid;
begin
  if not public.sportmap_account_access() then return 'unavailable'; end if;
  if offer_key is null or operation not in ('offer','accept','decline','withdraw') or operation is null
    or (operation='offer')<>(member_key is not null) then return 'invalid'; end if;
  select * into g from sportmap.games x where x.id=target_game for update;
  if not found or not sportmap.guest_seats_enabled(g) then return 'unavailable'; end if;
  tick:=clock_timestamp();
  select * into offer from sportmap.game_ownership_offers o where o.game_id=g.id and o.id=offer_key for update;

  if operation='offer' then
    if g.host_user_id is distinct from actor or not sportmap.game_handover_available(g,tick)
      or not sportmap.game_handover_candidate(g,member_key) then return 'unavailable'; end if;
    if g.schedule_revision is distinct from expected_revision then return 'stale'; end if;
    if offer.id is not null then
      return case when offer.sender_id=actor and offer.recipient_id=member_key and offer.revision=expected_revision
        and offer.state='pending' and offer.expires_at>tick then 'offered' else 'stale' end;
    end if;
    update sportmap.game_ownership_offers o set state='withdrawn',answered_at=tick
      where o.game_id=g.id and o.state='pending' and (o.expires_at<=tick or o.revision<>g.schedule_revision
        or o.sender_id is distinct from g.host_user_id or not sportmap.game_handover_candidate(g,o.recipient_id));
    if exists(select from sportmap.game_ownership_offers o where o.game_id=g.id and o.state='pending') then return 'pending'; end if;
    insert into sportmap.game_ownership_offers values(offer_key,g.id,actor,member_key,g.schedule_revision,'pending',
      tick,least(g.starts_at,tick+interval '24 hours'),null) on conflict(id) do nothing;
    if not found then return 'stale'; end if;
    insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
      values(member_key,'game_ownership_offered',path,'game-handover:'||offer_key||':offer') on conflict do nothing;
    return 'offered';
  end if;

  if offer.id is null or (operation='withdraw' and offer.sender_id is distinct from actor)
    or (operation in ('accept','decline') and offer.recipient_id is distinct from actor) then return 'unavailable'; end if;
  if (offer.state,operation) in (('accepted','accept'),('declined','decline'),('withdrawn','withdraw')) then return 'saved'; end if;
  if offer.state<>'pending' or offer.expires_at<=tick or offer.sender_id is distinct from g.host_user_id
    or offer.revision<>g.schedule_revision or g.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  if not sportmap.game_handover_available(g,tick)
    or (operation<>'withdraw' and not sportmap.game_handover_candidate(g,actor)) then return 'unavailable'; end if;

  update sportmap.game_ownership_offers o set state=case operation when 'accept' then 'accepted' when 'decline' then 'declined' else 'withdrawn' end,
    answered_at=tick where o.id=offer_key;
  if operation='accept' then
    select * into capacity from sportmap.session_capacity s where s.game_id=g.id;
    if not found then
      select g.open_slots+held_allocations into total from sportmap.session_slot_usage(g.id);
      insert into sportmap.session_capacity(game_id,participant_limit,simultaneous,host_plays,creation_fingerprint)
        values(g.id,total,total,false,sha256(convert_to('legacy-game-handover:'||g.id,'UTF8')))
        returning * into capacity;
    end if;
    update sportmap.game_guest_seats set token_digest=null,link_revision=null,link_expires_at=null
      where game_id=g.id and state='held' and token_digest is not null;
    update sportmap.session_capacity s set host_plays=true where s.game_id=g.id;
    -- Removing the new host's confirmed participation releases one allocation. Consume
    -- it again unless the former host already occupied the organizer's playing seat.
    update sportmap.participations p set status='withdrawn',offer_expires_at=null
      where p.game_id=g.id and p.player_id=actor;
    update sportmap.games x set host_user_id=actor,open_slots=x.open_slots-(not capacity.host_plays)::int where x.id=g.id;
    perform sportmap.advance_waitlist(g.id);
    insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
      select p.player_id,'game_ownership_changed','/games/'||g.id,'game-handover:'||offer_key||':'||p.player_id
      from sportmap.participations p where p.game_id=g.id and p.player_id<>actor
        and p.status in ('confirmed','offered','needs_reconfirmation','waitlisted','pending')
      on conflict do nothing;
  end if;
  other:=case when actor=offer.sender_id then offer.recipient_id else offer.sender_id end;
  insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
    select other,case when operation='accept' then 'game_ownership_changed' else 'game_ownership_closed' end,
      case when operation='accept' then '/games/'||g.id else path end,'game-handover:'||offer_key||':'||operation
    where other is not null and not sportmap.group_blocked(actor,other) on conflict do nothing;
  return 'saved';
end
$$;

create function sportmap.revoke_game_handover() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update sportmap.game_ownership_offers o set state='withdrawn',answered_at=clock_timestamp()
    where o.game_id=old.game_id and o.recipient_id=old.player_id and o.state='pending';
  return null;
end
$$;
create trigger revoke_game_handover_on_leave after update of status on sportmap.participations
for each row when(old.status='confirmed' and new.status<>'confirmed') execute function sportmap.revoke_game_handover();
create trigger revoke_game_handover_on_delete after delete on sportmap.participations
for each row when(old.status='confirmed') execute function sportmap.revoke_game_handover();

revoke all on function sportmap.game_handover_available(sportmap.games,timestamptz),
  sportmap.game_handover_candidate(sportmap.games,uuid),sportmap.revoke_game_handover(),
  public.sportmap_game_handover(text),public.sportmap_manage_game_handover(text,integer,uuid,text,uuid)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_game_handover(text),
  public.sportmap_manage_game_handover(text,integer,uuid,text,uuid) to authenticated;
notify pgrst,'reload schema';
