create table sportmap.pool_admission_agreements (
  game_id text not null references sportmap.games on delete cascade,
  player_id uuid not null references auth.users on delete cascade,
  revision integer not null check(revision>=0),
  minimum_m integer not null check(minimum_m between 25 and 50000),
  agreed_at timestamptz not null default clock_timestamp(),
  primary key(game_id,player_id,revision)
);
alter table sportmap.pool_admission_agreements enable row level security;
revoke all on sportmap.pool_admission_agreements from public,anon,authenticated,sportmap_discovery_reader;

create function sportmap.pool_admission_met(g sportmap.games,player uuid)
returns boolean language sql stable set search_path='' as $$
  select g.brief#>>'{swimming,minimumContinuousMeters}' is null or exists(select from sportmap.pool_admission_agreements a
    where a.game_id=g.id and a.player_id=player and a.revision=g.schedule_revision
      and a.minimum_m=(g.brief#>>'{swimming,minimumContinuousMeters}')::integer)
$$;

create function sportmap.pool_admission_guard(target_game text,expected_revision integer)
returns text language sql stable set search_path='' as $$
  select case when g.sport_domain#>>'{context,environment}'='open-water' then 'unavailable'
    when not sportmap.pool_admission_met(g,auth.uid()) then 'swimming_minimum_required' end
  from sportmap.games g join sportmap.venues v on v.id=g.venue_id and v.is_public
  where g.id=target_game and g.sport_id='swimming' and g.schedule_revision=expected_revision
    and g.host_user_id<>auth.uid() and g.status='open' and g.starts_at>now() and sportmap.guest_seats_enabled(g)
$$;

create function sportmap.assert_pool_admission() returns trigger
language plpgsql security definer set search_path='' as $$
declare g sportmap.games%rowtype;
begin
  select * into g from sportmap.games x where x.id=new.game_id and x.sport_id='swimming' for update;
  if found and sportmap.guest_seats_enabled(g) and not sportmap.pool_admission_met(g,new.player_id)
    then raise check_violation using message='A current swimming ability declaration is required'; end if;
  if found and sportmap.guest_seats_enabled(g) and g.sport_domain#>>'{context,environment}'='open-water'
    then raise check_violation using message='Open-water sessions are informational'; end if;
  return new;
end
$$;
create trigger pool_admission before insert or update of status on sportmap.participations for each row
  when(new.status in ('pending','waitlisted','offered','confirmed')) execute function sportmap.assert_pool_admission();

alter function public.sportmap_request_slot_v2(text,integer,text) set schema sportmap;
alter function sportmap.sportmap_request_slot_v2(text,integer,text) rename to request_slot_through_cycling;
create function public.sportmap_request_slot_v2(target_game_id text,expected_revision integer,target_position text)
returns text language plpgsql security definer set search_path='' as $$
declare guard text;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  guard:=sportmap.pool_admission_guard(target_game_id,expected_revision);
  if guard is not null then return guard; end if;
  return sportmap.request_slot_through_cycling(target_game_id,expected_revision,target_position);
end
$$;

alter function public.sportmap_reconfirm_slot(text,integer) set schema sportmap;
alter function sportmap.sportmap_reconfirm_slot(text,integer) rename to reconfirm_slot_through_cycling;
create function public.sportmap_reconfirm_slot(target_game_id text,expected_revision integer)
returns text language plpgsql security definer set search_path='' as $$
declare guard text;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  guard:=sportmap.pool_admission_guard(target_game_id,expected_revision);
  if guard is not null then return guard; end if;
  return sportmap.reconfirm_slot_through_cycling(target_game_id,expected_revision);
end
$$;

alter function public.sportmap_set_activity_group(text,integer,uuid,text) set schema sportmap;
alter function sportmap.sportmap_set_activity_group(text,integer,uuid,text) rename to set_activity_group_through_cycling;
create function public.sportmap_set_activity_group(target_game_id text,expected_revision integer,chosen_group uuid,operation text)
returns text language plpgsql security definer set search_path='' as $$
declare guard text;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  guard:=sportmap.pool_admission_guard(target_game_id,expected_revision);
  if guard is not null then return guard; end if;
  return sportmap.set_activity_group_through_cycling(target_game_id,expected_revision,chosen_group,operation);
end
$$;

alter function public.sportmap_claim_activity_guest_seat(text,uuid,uuid) set schema sportmap;
alter function sportmap.sportmap_claim_activity_guest_seat(text,uuid,uuid) rename to claim_activity_guest_through_cycling;
create function public.sportmap_claim_activity_guest_seat(target_game text,link_token uuid,chosen_group uuid)
returns text language plpgsql security definer set search_path='' as $$
declare guard text;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  select sportmap.pool_admission_guard(g.id,g.schedule_revision) into guard from sportmap.games g where g.id=target_game;
  if guard is not null then return guard; end if;
  return sportmap.claim_activity_guest_through_cycling(target_game,link_token,chosen_group);
end
$$;

create function public.sportmap_set_pool_entry(target_game text,expected_revision integer,agreed_minimum integer,
  chosen_group uuid,operation text)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  result text;
  minimum int;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if not coalesce(operation in ('request','reconfirm'),false) then return 'unavailable'; end if;
  select * into g from sportmap.games x where x.id=target_game and x.brief?'swimming' and x.sport_id='swimming'
    and x.status='open' and x.starts_at>clock_timestamp() and x.host_user_id<>actor for update;
  if not found or not sportmap.guest_seats_enabled(g) or sportmap.group_blocked(actor,g.host_user_id) then return 'unavailable'; end if;
  if g.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  minimum:=(g.brief#>>'{swimming,minimumContinuousMeters}')::integer;
  if minimum is distinct from agreed_minimum then return 'swimming_minimum_required'; end if;

  begin
    if minimum is not null then
      insert into sportmap.pool_admission_agreements(game_id,player_id,revision,minimum_m)
        values(g.id,actor,g.schedule_revision,minimum) on conflict do nothing;
    end if;
    if sportmap.session_activity_groups(g) is not null then
      result:=public.sportmap_set_activity_group(g.id,expected_revision,chosen_group,operation);
    elsif operation='request' then
      result:=public.sportmap_request_slot_v2(g.id,expected_revision,null);
    else
      result:=public.sportmap_reconfirm_slot(g.id,expected_revision);
    end if;
    if not coalesce(result in ('pending','confirmed','waitlisted','offered','needs_reconfirmation','expired'),false)
      then raise sqlstate 'SM537'; end if;
    return result;
  exception when sqlstate 'SM537' then return result;
  end;
end
$$;

create function public.sportmap_claim_pool_guest_seat(target_game text,link_token uuid,agreed_minimum integer,chosen_group uuid)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  result text;
  minimum integer;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if link_token is null then return 'invalid'; end if;
  select * into g from sportmap.games x where x.id=target_game and x.sport_id='swimming' and x.brief?'swimming'
    and x.status='open' and x.starts_at>clock_timestamp() and x.host_user_id<>actor for update;
  if not found or not sportmap.guest_seats_enabled(g) or sportmap.group_blocked(actor,g.host_user_id) then return 'unavailable'; end if;
  minimum:=(g.brief#>>'{swimming,minimumContinuousMeters}')::integer;
  if minimum is distinct from agreed_minimum then return 'swimming_minimum_required'; end if;
  begin
    if minimum is not null then
      insert into sportmap.pool_admission_agreements(game_id,player_id,revision,minimum_m)
        values(g.id,actor,g.schedule_revision,minimum) on conflict do nothing;
    end if;
    result:=public.sportmap_claim_activity_guest_seat(g.id,link_token,chosen_group);
    if result is distinct from 'linked' then raise sqlstate 'SM538'; end if;
    return result;
  exception when sqlstate 'SM538' then return result;
  end;
end
$$;

revoke all on function sportmap.pool_admission_met(sportmap.games,uuid),sportmap.pool_admission_guard(text,integer),
  sportmap.assert_pool_admission(),sportmap.request_slot_through_cycling(text,integer,text),
  sportmap.reconfirm_slot_through_cycling(text,integer),sportmap.set_activity_group_through_cycling(text,integer,uuid,text),
  sportmap.claim_activity_guest_through_cycling(text,uuid,uuid),public.sportmap_request_slot_v2(text,integer,text),
  public.sportmap_reconfirm_slot(text,integer),public.sportmap_set_activity_group(text,integer,uuid,text),
  public.sportmap_claim_activity_guest_seat(text,uuid,uuid),public.sportmap_set_pool_entry(text,integer,integer,uuid,text),
  public.sportmap_claim_pool_guest_seat(text,uuid,integer,uuid) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_request_slot_v2(text,integer,text),public.sportmap_reconfirm_slot(text,integer),
  public.sportmap_set_activity_group(text,integer,uuid,text),public.sportmap_claim_activity_guest_seat(text,uuid,uuid),
  public.sportmap_set_pool_entry(text,integer,integer,uuid,text),public.sportmap_claim_pool_guest_seat(text,uuid,integer,uuid) to authenticated;
notify pgrst,'reload schema';
