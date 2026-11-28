create function sportmap.game_pair_can_register(host uuid, inviter uuid, partner uuid)
returns boolean language sql stable set search_path='' as $$
  select host is not null and inviter is not null and partner is not null
    and not sportmap.group_blocked(host,inviter) and not sportmap.group_blocked(host,partner)
    and not sportmap.group_blocked(inviter,partner)
    and not exists(select from sportmap.account_restrictions r where r.user_id in (host,inviter,partner))
$$;

create or replace function sportmap.pair_waitlist_eligible(r sportmap.game_pair_requests)
returns boolean language sql stable set search_path='' as $$
  select exists (select from sportmap.player_invites i join sportmap.games g on g.id=r.game_id
    where i.id=r.connection_id and i.status='accepted'
      and sportmap.game_pair_can_register(g.host_user_id,r.inviter_id,r.partner_id))
    and not exists (select from sportmap.participations p
      where p.game_id=r.game_id and p.player_id in (r.inviter_id,r.partner_id)
        and p.status in ('pending','confirmed','rejected','needs_reconfirmation','waitlisted','offered'))
$$;

create or replace function public.sportmap_pair_contacts(target_game_id text)
returns table(connection_id uuid, alias text)
language sql stable security definer set search_path='' as $$
  select i.id, coalesce(nullif(p.display_name,''),'Bạn chơi '||upper(left(p.id::text,6)))
  from sportmap.games g
  join sportmap.player_invites i on i.sport_id=g.sport_id and i.status='accepted'
  join sportmap.player_profiles p on p.user_id=case when i.sender_id=auth.uid() then i.recipient_id else i.sender_id end
  where g.id=target_game_id and g.status='open' and g.starts_at>now()
    and g.host_user_id not in (i.sender_id,i.recipient_id) and auth.uid() in (i.sender_id,i.recipient_id)
    and public.sportmap_account_access() and sportmap.pair_game_enabled(g)
    and sportmap.game_pair_can_register(g.host_user_id,i.sender_id,i.recipient_id)
  order by i.created_at desc,i.id limit 30
$$;

create function sportmap.active_game_pair_requests(include_waitlist boolean)
returns table(id uuid,game_id text,title text,status text,role text,schedule_revision integer,
  starts_at timestamptz,expires_at timestamptz,time_zone text,confirmed_offer boolean,waitlist_enabled boolean)
language sql stable set search_path='' as $$
  select r.id,g.id,g.title_vi,r.status,
    case when g.host_user_id=a.id then 'host' when r.partner_id=a.id then 'partner' else 'inviter' end,
    g.schedule_revision,g.starts_at,r.expires_at,c.time_zone,
    r.status='offered' and case when a.id=r.inviter_id then r.inviter_confirmed
      when a.id=r.partner_id then r.partner_confirmed else false end,
    sportmap.waitlist_enabled(g.venue_id) is true
  from (select auth.uid() id) a
  join sportmap.game_pair_requests r on r.status in ('invited','pending','queued','offered') and r.expires_at>now()
  join sportmap.games g on g.id=r.game_id and g.schedule_revision=r.revision
  join sportmap.venues v on v.id=g.venue_id
  join sportmap.cities c on c.id=v.city_id
  join sportmap.player_invites i on i.id=r.connection_id and i.status='accepted'
  where g.status='open' and g.starts_at>now() and public.sportmap_account_access() and sportmap.pair_game_enabled(g)
    and (a.id in (r.inviter_id,r.partner_id) or (a.id=g.host_user_id and r.status in ('pending','queued','offered')))
    and case when r.status in ('invited','pending') then sportmap.game_pair_can_register(g.host_user_id,r.inviter_id,r.partner_id)
      else include_waitlist and sportmap.waitlist_enabled(g.venue_id) and sportmap.pair_waitlist_eligible(r) end
  order by (r.status='offered') desc,(g.host_user_id=a.id or (r.partner_id=a.id and r.status='invited')) desc,g.starts_at,r.created_at,r.id
  limit 40
$$;

create or replace function public.sportmap_my_game_pairs()
returns table(id uuid,game_id text,title text,status text,role text,schedule_revision integer,
  starts_at timestamptz,expires_at timestamptz,time_zone text)
language sql stable security definer set search_path='' as $$
  select p.id,p.game_id,p.title,p.status,p.role,p.schedule_revision,p.starts_at,p.expires_at,p.time_zone
  from sportmap.active_game_pair_requests(false) p
$$;

create or replace function public.sportmap_my_game_pairs_v2()
returns table(id uuid,game_id text,title text,status text,role text,schedule_revision integer,
  starts_at timestamptz,expires_at timestamptz,time_zone text,confirmed_offer boolean,waitlist_enabled boolean)
language sql stable security definer set search_path='' as $$
  select * from sportmap.active_game_pair_requests(true)
$$;

alter function sportmap.change_game_pair_without_rating(text,integer,text,uuid) rename to apply_game_pair_change;

create function sportmap.change_game_pair_without_rating(target_game_id text,expected_revision integer,operation text,target_id uuid)
returns text language plpgsql set search_path='' as $$
declare
  actor uuid:=auth.uid();
  game sportmap.games%rowtype;
  pair sportmap.game_pair_requests%rowtype;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if operation in ('invite','accept','approve','queue','confirm') then
    select * into game from sportmap.games g where g.id=target_game_id for update;
    if found and game.schedule_revision=expected_revision and game.status='open' then
      if operation='invite' then
        if exists (select from sportmap.player_invites i where i.id=target_id and i.status='accepted'
          and i.sport_id=game.sport_id and actor in (i.sender_id,i.recipient_id)
          and not sportmap.game_pair_can_register(game.host_user_id,i.sender_id,i.recipient_id)) then
          return 'unavailable';
        end if;
      else
        select * into pair from sportmap.game_pair_requests r where r.id=target_id and r.game_id=game.id
          and r.revision=expected_revision and r.status in ('invited','pending','queued','offered')
          and case operation when 'accept' then actor=r.partner_id when 'confirm' then actor in (r.inviter_id,r.partner_id)
            else actor=game.host_user_id end;
        if found and not sportmap.game_pair_can_register(game.host_user_id,pair.inviter_id,pair.partner_id) then
          -- Reuse the game lock and queue wall clock to release the entire already-held pair once.
          if pair.status in ('queued','offered') then perform sportmap.advance_waitlist(game.id); end if;
          return 'unavailable';
        end if;
      end if;
    end if;
  end if;
  return sportmap.apply_game_pair_change(target_game_id,expected_revision,operation,target_id);
end
$$;

revoke all on function sportmap.game_pair_can_register(uuid,uuid,uuid),sportmap.active_game_pair_requests(boolean),
  sportmap.change_game_pair_without_rating(text,integer,text,uuid),sportmap.apply_game_pair_change(text,integer,text,uuid)
  from public,anon,authenticated,sportmap_discovery_reader;
