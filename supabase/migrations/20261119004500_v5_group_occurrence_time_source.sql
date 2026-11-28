-- Preserve one-off dates already entered through the game editor.
update sportmap.sport_group_occurrences o set starts_at=g.starts_at,explicit_change=true,edit_version=o.edit_version+1
from sportmap.games g where g.id=o.game_id and g.starts_at is distinct from o.starts_at;

create function sportmap.check_group_occurrence_time() returns trigger
language plpgsql set search_path='' security definer as $$
begin
  if new.starts_at is distinct from old.starts_at and exists(
    select from sportmap.sport_group_occurrences o join sportmap.sport_groups s on s.id=o.group_id
    join sportmap.venues v on v.id=s.venue_id join sportmap.cities c on c.id=v.city_id
    join sportmap.countries co on co.code=c.country_code and co.sport_groups_enabled and co.session_locations_enabled
    where o.game_id=old.id and o.starts_at is distinct from new.starts_at) then
      raise check_violation using message='group_occurrence_time_uses_calendar';
  end if;
  return new;
end
$$;
create trigger group_occurrence_time_source before update of starts_at on sportmap.games
for each row execute function sportmap.check_group_occurrence_time();

create or replace function sportmap.fill_group_calendar(g sportmap.sport_groups,zone text,now_at timestamptz)
returns integer language plpgsql set search_path='' as $$
declare changes integer;
begin
  insert into sportmap.sport_group_occurrences as existing(group_id,local_date,starts_at)
  select g.id,d.anchor,d.starts_at from sportmap.upcoming_group_dates(g,zone,now_at) d
  where not exists(select from sportmap.sport_group_occurrences x
    left join sportmap.games live on live.id=x.game_id
    where x.group_id=g.id and x.local_date<>d.anchor and not x.cancelled
      and coalesce(live.status,'open')<>'cancelled' and coalesce(live.starts_at,x.starts_at)=d.starts_at)
  order by d.anchor on conflict(group_id,local_date) do update set
    starts_at=excluded.starts_at,cancelled=false,edit_version=existing.edit_version+1
    where existing.cancelled and not existing.explicit_change and existing.game_id is null;
  get diagnostics changes=row_count;
  update sportmap.sport_groups s set calendar_refresh_after=now_at+interval '12 hours' where s.id=g.id and s.schedule_version>0;
  return changes;
end
$$;

create or replace function sportmap.adjust_group_occurrence(g sportmap.sport_groups,occ sportmap.sport_group_occurrences,
  replacement timestamptz,reason text,is_explicit boolean)
returns text language plpgsql set search_path='' as $$
declare
  live sportmap.games%rowtype;
  previous_start timestamptz;
  tick timestamptz:=clock_timestamp();
begin
  if occ.cancelled then return case when replacement is null then 'unchanged' else 'unavailable' end; end if;
  if occ.game_id is not null then
    select * into live from sportmap.games x where x.id=occ.game_id for update;
    if live.status not in ('open','closed') or (replacement is not null and live.status<>'open') then return 'unavailable'; end if;
  end if;
  previous_start:=coalesce(live.starts_at,occ.starts_at);
  if previous_start<=tick or replacement<=tick then return 'unavailable'; end if;

  -- A rollback can temporarily restore the old editor. Preserve its override if the series job later sees it.
  if not is_explicit and previous_start is distinct from occ.starts_at then
    update sportmap.sport_group_occurrences o set starts_at=previous_start,explicit_change=true,edit_version=o.edit_version+1
      where o.id=occ.id;
    return 'saved';
  end if;
  if replacement=previous_start then return 'unchanged'; end if;
  if replacement is not null and exists(select from sportmap.sport_group_occurrences x
    left join sportmap.games actual on actual.id=x.game_id
    where x.group_id=g.id and x.id<>occ.id and not x.cancelled and coalesce(actual.status,'open')<>'cancelled'
      and coalesce(actual.starts_at,x.starts_at)=replacement) then return 'conflict'; end if;

  insert into sportmap.group_occurrence_schedule_history(occurrence_id,version,starts_at,change_reason)
    values(occ.id,occ.edit_version,previous_start,reason);

  -- Lock and update the source occurrence before the linked game. Other game edits
  -- can change the venue or terms while keeping the same calendar time.
  update sportmap.sport_group_occurrences o set edit_version=o.edit_version+1,
    starts_at=coalesce(replacement,previous_start),cancelled=replacement is null,explicit_change=o.explicit_change or is_explicit
    where o.id=occ.id;
  if live.id is null then
    insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
      select r.user_id,'group_schedule_changed','/groups/'||g.id||'?occurrence='||occ.id||'#calendar',
        'group-occurrence:'||occ.id||':'||(occ.edit_version+1)||':'||r.user_id
      from sportmap.sport_group_rsvps r where r.occurrence_id=occ.id and r.user_id<>g.owner_id
        and not sportmap.group_blocked(r.user_id,g.owner_id)
      on conflict do nothing;
  elsif replacement is not null then
    insert into sportmap.game_schedule_history(game_id,revision,venue_id,starts_at,fee_minor,replaced_at,sport_domain)
      values(live.id,live.schedule_revision,live.venue_id,live.starts_at,live.fee_minor,tick,live.sport_domain);
    update sportmap.games x set starts_at=replacement,schedule_revision=live.schedule_revision+1 where x.id=live.id;
    update sportmap.participations p
      set status=case when p.status in ('confirmed','needs_reconfirmation') then 'needs_reconfirmation' else 'schedule_changed' end,
        offer_expires_at=case when p.status in ('confirmed','needs_reconfirmation') then least(replacement,tick+interval '24 hours') end
      where p.game_id=live.id and p.status in ('pending','confirmed','needs_reconfirmation','waitlisted','offered');
  end if;
  delete from sportmap.sport_group_rsvps where occurrence_id=occ.id;
  return 'saved';
end
$$;

create function public.sportmap_game_group_schedule(target_game text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('edit',case when sportmap.can_schedule_group(s,auth.uid())
    then jsonb_build_object('group',s.id,'occurrence',o.id) end)
  from sportmap.games g join sportmap.sport_group_occurrences o on o.game_id=g.id
  join sportmap.sport_groups s on s.id=o.group_id join sportmap.venues v on v.id=s.venue_id
  join sportmap.cities c on c.id=v.city_id join sportmap.countries co on co.code=c.country_code and co.sport_groups_enabled and co.session_locations_enabled
  where g.id=target_game and g.host_user_id=auth.uid() and public.sportmap_account_access()
$$;

revoke all on function sportmap.check_group_occurrence_time(),public.sportmap_game_group_schedule(text)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_game_group_schedule(text) to authenticated;
notify pgrst,'reload schema';
