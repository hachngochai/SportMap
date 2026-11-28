-- A team's representative may accept one opponent for a kickoff time. The send
-- and answer paths both lock the two team rows in UUID order.
create or replace function public.sportmap_answer_team_invite(country text, invite uuid, answer text) returns text
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  proposal sportmap.sport_team_invites%rowtype;
  sender sportmap.sport_groups%rowtype;
  recipient sportmap.sport_groups%rowtype;
begin
  if not public.sportmap_account_access() or answer is null or answer not in ('accepted','declined','withdrawn','cancelled')
  then return 'unavailable'; end if;
  select * into proposal from sportmap.sport_team_invites i where i.id=invite;
  if not found then return 'unavailable'; end if;
  perform from sportmap.sport_groups g where g.id in (proposal.sender_group,proposal.recipient_group) order by g.id for update;
  select * into proposal from sportmap.sport_team_invites i where i.id=invite for update;
  if not found or proposal.starts_at<=now() then return 'unavailable'; end if;
  select g.* into sender from sportmap.sport_groups g
    join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
    where g.id=proposal.sender_group;
  select g.* into recipient from sportmap.sport_groups g
    join sportmap.group_catalog(country) c on c.venue_id=g.venue_id and c.sport_id=g.sport_id
    where g.id=proposal.recipient_group;
  if sender.id is null or recipient.id is null then return 'unavailable'; end if;
  if (answer in ('accepted','declined') and actor=recipient.owner_id and proposal.status in ('pending',answer))
    or (answer='withdrawn' and actor=sender.owner_id and proposal.status in ('pending','withdrawn'))
    or (answer='cancelled' and actor in (sender.owner_id,recipient.owner_id) and proposal.status in ('accepted','cancelled'))
  then
    if answer='accepted' and sportmap.group_blocked(sender.owner_id,recipient.owner_id) then return 'unavailable'; end if;
    if proposal.status=answer then return 'saved'; end if;
    if answer='accepted' and exists (
      select from sportmap.sport_team_invites other where other.id<>proposal.id
        and other.starts_at=proposal.starts_at and other.status='accepted'
        and (other.sender_group in (sender.id,recipient.id) or other.recipient_group in (sender.id,recipient.id))
    ) then return 'full'; end if;
    update sportmap.sport_team_invites set status=answer where id=proposal.id;
    return 'saved';
  end if;
  return 'unavailable';
end
$$;

alter table sportmap.user_notifications drop constraint user_notifications_kind_check;
alter table sportmap.user_notifications add constraint user_notifications_kind_check
  check (kind in ('reminder','direct_message','game_message','intent_converted','attendance','report_reviewed','team_invite','team_match'));

create function sportmap.notify_team_invite() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and new.status=old.status then return null; end if;
  insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
  select other.owner_id,case when new.status='pending' then 'team_invite' else 'team_match' end,
    '/groups#team-'||other.id::text,'team:'||new.id::text||':'||new.status
  from sportmap.sport_groups other
  join sportmap.venues v on v.id=other.venue_id
  join sportmap.cities c on c.id=v.city_id
  join sportmap.countries co on co.code=c.country_code and co.session_locations_enabled and co.core_features_enabled
  where other.id in (new.sender_group,new.recipient_group) and other.owner_id is distinct from auth.uid()
  on conflict do nothing;
  return null;
end
$$;
revoke all on function sportmap.notify_team_invite() from public,anon,authenticated,sportmap_discovery_reader;
create trigger notify_team_invite after insert or update of status on sportmap.sport_team_invites
for each row execute function sportmap.notify_team_invite();

CREATE OR REPLACE FUNCTION public.sportmap_send_team_invite(country text, request_id uuid, from_team uuid, code uuid, local_start timestamp without time zone)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := auth.uid();
  sender sportmap.sport_groups%rowtype;
  recipient sportmap.sport_groups%rowtype;
  sender_city text;
  zone_name text;
  starts timestamptz;
begin
  if not public.sportmap_account_access() or request_id is null or local_start is null or not isfinite(local_start) then return 'invalid'; end if;
  -- Serialize code rotation and both directions of the same pairing in the same lock order.
  perform from sportmap.sport_groups g where g.id = from_team or g.team_code = code order by g.id for update;
  select g.* into sender from sportmap.sport_groups g where g.id = from_team and g.owner_id = actor and g.kind = 'team';
  if not found then return 'unavailable'; end if;
  select c.city_id, c.zone into sender_city, zone_name from sportmap.group_catalog(country) c
    where c.venue_id = sender.venue_id and c.sport_id = sender.sport_id;
  if not found then return 'unavailable'; end if;
  select g.* into recipient from sportmap.sport_groups g
  join sportmap.group_catalog(country) c on c.venue_id = g.venue_id and c.sport_id = g.sport_id
  where g.team_code = code and g.kind = 'team' and g.owner_id <> actor
    and g.sport_id = sender.sport_id
    and (c.city_id = sender_city or sportmap.session_location_capability(country)=1);
  if not found or sportmap.group_blocked(actor, recipient.owner_id) then return 'unavailable'; end if;
  starts := local_start at time zone zone_name;
  if starts <= now() or starts > now() + interval '30 days'
    or (starts at time zone zone_name) <> local_start then return 'invalid'; end if;
  if exists (select from sportmap.sport_team_invites i where i.id = request_id and i.sender_group = sender.id
    and i.recipient_group = recipient.id and i.starts_at = starts) then return 'saved'; end if;
  if exists (select from sportmap.sport_team_invites i where i.starts_at = starts and i.status in ('pending','accepted')
    and ((i.sender_group = sender.id and i.recipient_group = recipient.id)
      or (i.sender_group = recipient.id and i.recipient_group = sender.id))) then return 'unavailable'; end if;
  if (select count(*) from sportmap.sport_team_invites where sender_group = sender.id and created_at > now() - interval '1 day') >= 10
    or (select count(*) from sportmap.sport_team_invites where sender_group = sender.id
      and starts_at > now() and status in ('pending','accepted')) >= 20
    or (select count(*) from sportmap.sport_team_invites where recipient_group = recipient.id
      and starts_at > now() and status in ('pending','accepted')) >= 20 then return 'limited'; end if;
  insert into sportmap.sport_team_invites (id, sender_group, recipient_group, starts_at)
  values (request_id, sender.id, recipient.id, starts) on conflict do nothing;
  return case when found then 'saved' else 'unavailable' end;
end $function$;
notify pgrst, 'reload schema';
