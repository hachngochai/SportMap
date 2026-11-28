create table sportmap.group_ownership_offers (
  id uuid primary key,
  group_id uuid not null references sportmap.sport_groups on delete cascade,
  sender_id uuid not null references auth.users on delete cascade,
  recipient_id uuid not null references auth.users on delete cascade,
  state text not null check(state in ('pending','accepted','declined','withdrawn','expired')),
  offered_at timestamptz not null,
  expires_at timestamptz not null check(expires_at>offered_at),
  answered_at timestamptz,
  check(sender_id<>recipient_id),
  check((state='pending')=(answered_at is null))
);
create unique index one_group_ownership_offer on sportmap.group_ownership_offers(group_id) where state='pending';
alter table sportmap.group_ownership_offers enable row level security;
revoke all on sportmap.group_ownership_offers from public,anon,authenticated,sportmap_discovery_reader;

alter table sportmap.user_notifications drop constraint user_notifications_kind_check;
alter table sportmap.user_notifications add constraint user_notifications_kind_check
  check(kind in ('reminder','direct_message','game_message','intent_converted','attendance','report_reviewed',
    'team_invite','team_match','pickleball_pair_released','activity_left_early','cycling_review_requested','cycling_review_decided',
    'session_expense_changed','session_expense_disputed','group_schedule_changed','group_occurrence_published',
    'group_ownership_offered','group_ownership_accepted','group_ownership_closed','group_owner_deleted'));

create function public.sportmap_group_handover(country text,target_group uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('canOffer',g.owner_id=auth.uid(),'timeZone',c.zone,
    'candidates',case when g.owner_id=auth.uid() then (select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'alias',m.alias)
      order by m.alias,m.id),'[]'::jsonb) from sportmap.sport_group_members m where m.group_id=g.id and m.approved
      and m.user_id<>g.owner_id and not sportmap.group_blocked(m.user_id,g.owner_id)
      and not exists(select from sportmap.account_restrictions a where a.user_id=m.user_id)) else '[]'::jsonb end,
    'offer',(select jsonb_build_object('id',o.id,'recipient',r.alias,'incoming',o.recipient_id=auth.uid(),'expiresAt',o.expires_at,
      'from',viewer.alias) from sportmap.group_ownership_offers o
      join sportmap.sport_group_members r on r.group_id=g.id and r.user_id=o.recipient_id and r.approved
      join sportmap.sport_group_members viewer on viewer.group_id=g.id and viewer.user_id=o.sender_id
      where o.group_id=g.id and o.state='pending' and o.expires_at>now() and o.sender_id=g.owner_id
        and auth.uid() in (o.sender_id,o.recipient_id) and not sportmap.group_blocked(o.recipient_id,g.owner_id)
        and not exists(select from sportmap.account_restrictions a where a.user_id in (o.recipient_id,o.sender_id))))
  from sportmap.sport_groups g
  join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
  where g.id=target_group and public.sportmap_account_access() and sportmap.session_location_capability(country)=1
    and exists(select from sportmap.sport_group_members m where m.group_id=g.id and m.user_id=auth.uid() and m.approved)
    and not sportmap.group_blocked(g.owner_id,auth.uid())
$$;

create function public.sportmap_manage_group_handover(country text,target_group uuid,offer_key uuid,operation text,member_key uuid)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.sport_groups%rowtype;
  offer sportmap.group_ownership_offers%rowtype;
  receiver uuid;
  tick timestamptz;
  other uuid;
  notice text;
begin
  if not public.sportmap_account_access() or sportmap.session_location_capability(country) is distinct from 1 then return 'unavailable'; end if;
  if offer_key is null or operation not in ('offer','accept','decline','withdraw') or operation is null
    or (operation='offer')<>(member_key is not null) then return 'invalid'; end if;
  select s.* into g from sportmap.sport_groups s
    join sportmap.group_catalog(country) c on c.venue_id=s.venue_id and c.sport_id=s.sport_id
    where s.id=target_group for update of s;
  if not found then return 'unavailable'; end if;
  tick:=clock_timestamp();
  select * into offer from sportmap.group_ownership_offers o where o.group_id=g.id and o.id=offer_key for update;

  if operation='offer' then
    if g.owner_id<>actor then return 'unavailable'; end if;
    select m.user_id into receiver from sportmap.sport_group_members m where m.group_id=g.id and m.id=member_key and m.approved
      and m.user_id<>actor and not sportmap.group_blocked(actor,m.user_id)
      and not exists(select from sportmap.account_restrictions a where a.user_id=m.user_id);
    if not found then return 'unavailable'; end if;
    if offer.id is not null then return case when offer.sender_id=actor and offer.recipient_id=receiver
        and offer.state='pending' and offer.expires_at>tick then 'offered' else 'stale' end; end if;
    update sportmap.group_ownership_offers o set state=case when o.expires_at<=tick then 'expired' else 'withdrawn' end,answered_at=tick
      where o.group_id=g.id and o.state='pending' and (o.expires_at<=tick
        or not exists(select from sportmap.sport_group_members m where m.group_id=g.id and m.user_id=o.recipient_id and m.approved)
        or sportmap.group_blocked(o.recipient_id,actor)
        or exists(select from sportmap.account_restrictions a where a.user_id=o.recipient_id));
    if exists(select from sportmap.group_ownership_offers o where o.group_id=g.id and o.state='pending') then return 'pending'; end if;
    insert into sportmap.group_ownership_offers values(offer_key,g.id,actor,receiver,'pending',tick,tick+interval '7 days',null)
      on conflict(id) do nothing;
    if not found then return 'stale'; end if;
    insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
      values(receiver,'group_ownership_offered','/groups/'||g.id||'#group-handover','group-handover:'||offer_key||':offer')
      on conflict do nothing;
    return 'offered';
  end if;

  if offer.id is null or (operation='withdraw' and offer.sender_id<>actor)
    or (operation in ('accept','decline') and offer.recipient_id<>actor) then return 'unavailable'; end if;
  if (offer.state,operation) in (('accepted','accept'),('declined','decline'),('withdrawn','withdraw')) then return 'saved'; end if;
  if offer.state<>'pending' or offer.expires_at<=tick or offer.sender_id<>g.owner_id then return 'stale'; end if;
  if operation<>'withdraw' and (sportmap.group_blocked(g.owner_id,actor)
    or exists(select from sportmap.account_restrictions a where a.user_id=g.owner_id)
    or not exists(select from sportmap.sport_group_members m where m.group_id=g.id and m.user_id=actor and m.approved)) then return 'unavailable'; end if;

  if operation='accept' then
    update sportmap.sport_groups s set owner_id=actor,join_code=gen_random_uuid(),
      team_code=case when s.kind='team' then gen_random_uuid() end where s.id=g.id;
    update sportmap.sport_group_members m set can_schedule=false where m.group_id=g.id and m.user_id in (actor,g.owner_id);
    -- Pending invitations are sent by the previous representative. Completed agreements retain their revisions.
    update sportmap.sport_team_invites invite
      set status=case when invite.sender_group=g.id then 'withdrawn' else 'declined' end
      where g.kind='team' and g.id in (invite.sender_group,invite.recipient_group) and invite.status='pending';
  end if;
  update sportmap.group_ownership_offers o set state=case operation when 'accept' then 'accepted' when 'decline' then 'declined' else 'withdrawn' end,
    answered_at=tick where o.id=offer_key;
  other:=case when actor=offer.sender_id then offer.recipient_id else offer.sender_id end;
  notice:=case when operation='accept' then 'group_ownership_accepted' else 'group_ownership_closed' end;
  insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
    select other,notice,'/groups/'||g.id||'#group-handover','group-handover:'||offer_key||':'||operation
      where not sportmap.group_blocked(actor,other) on conflict do nothing;
  return 'saved';
end
$$;

create function sportmap.notify_sport_group_closure() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select from sportmap.venues v join sportmap.cities c on c.id=v.city_id
    where v.id=old.venue_id and sportmap.session_location_capability(c.country_code)=1) then
    insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
      select m.user_id,'group_owner_deleted','/groups','group-closure:'||old.id||':'||m.user_id
      from sportmap.sport_group_members m where m.group_id=old.id and m.approved and m.user_id<>old.owner_id
        and not sportmap.group_blocked(old.owner_id,m.user_id)
      on conflict do nothing;
  end if;
  return old;
end
$$;
create trigger notify_sport_group_closure before delete on sportmap.sport_groups
for each row execute function sportmap.notify_sport_group_closure();

create function sportmap.revoke_departed_group_handover() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='DELETE' or not new.approved then
    update sportmap.group_ownership_offers o set state='withdrawn',answered_at=clock_timestamp()
      where o.group_id=old.group_id and o.recipient_id=old.user_id and o.state='pending';
  end if;
  return null;
end
$$;
create trigger revoke_departed_group_handover after delete or update of approved on sportmap.sport_group_members
for each row execute function sportmap.revoke_departed_group_handover();

revoke all on function public.sportmap_group_handover(text,uuid),
  public.sportmap_manage_group_handover(text,uuid,uuid,text,uuid),sportmap.notify_sport_group_closure(),
  sportmap.revoke_departed_group_handover()
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_group_handover(text,uuid),
  public.sportmap_manage_group_handover(text,uuid,uuid,text,uuid) to authenticated;
notify pgrst,'reload schema';
