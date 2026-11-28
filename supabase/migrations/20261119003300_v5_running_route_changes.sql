create function public.sportmap_editable_running_plan(target_game text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('revision',g.schedule_revision,'plan',g.brief->'running','format',g.sport_domain->>'formatId')
  from sportmap.games g
  where g.id=target_game and g.sport_id='running' and g.brief?'running' and g.host_user_id=auth.uid()
    and g.status='open' and g.starts_at>now() and sportmap.guest_seats_enabled(g) and public.sportmap_account_access()
$$;

create function public.sportmap_change_running_plan(
  target_game text,expected_revision integer,request_id uuid,format_id text,plan jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  receipt sportmap.session_write_receipts%rowtype;
  changed_at timestamptz:=clock_timestamp();
  assessment jsonb;
  current_preset text;
  payload bytea:=sha256(convert_to(jsonb_build_array('running-plan',target_game,expected_revision,format_id,plan)::text,'UTF8'));
begin
  if not public.sportmap_account_access() then return 'unavailable'; end if;
  if request_id is null or not sportmap.valid_running_plan(plan) or not coalesce(format_id in ('road','track','trail'),false)
    or (plan->>'program'='trail' and format_id<>'trail') then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select * into g from sportmap.games x where x.id=target_game for update;
  if not found or g.host_user_id is distinct from actor or not(g.brief?'running') or not sportmap.guest_seats_enabled(g)
    then return 'unavailable'; end if;
  select * into receipt from sportmap.session_write_receipts r
    where r.actor_id=actor and r.request_id=sportmap_change_running_plan.request_id;
  if found then return case when receipt.fingerprint=payload then receipt.outcome else 'invalid' end; end if;
  if g.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  if g.status<>'open' or g.starts_at<=changed_at then return 'unavailable'; end if;
  select p.preset_id into current_preset from sportmap.game_session_presets p where p.game_id=g.id;
  if (current_preset is null and plan->>'program' is distinct from g.brief#>>'{running,program}')
    or (current_preset is not null and not sportmap.valid_running_preset(plan,current_preset))
    then return 'invalid'; end if;

  if plan#>>'{goal,kind}'='groups' and exists (
    select from jsonb_array_elements(plan#>'{goal,groups}') option where option->>'quota' is not null
      and (option->>'quota')::integer<(
        select count(*) from sportmap.activity_group_selections s
        join sportmap.participations p on p.game_id=s.game_id and p.player_id=s.player_id
        where s.game_id=g.id and s.group_id=(option->>'id')::uuid
          and (p.status='confirmed' or p.status='needs_reconfirmation' and p.offer_expires_at>changed_at)
      )
  ) then return 'full'; end if;
  assessment:=jsonb_build_object('version',1,'sportId','running','disciplineId','running','formatId',format_id,
    'purpose',case when plan->>'program' in ('interval','tempo') then 'practice' else 'social' end,
    'requirement','any','metrics','{}'::jsonb,'context',jsonb_build_object('session',plan->>'program','regroup',
      case when plan#>>'{goal,kind}'='groups' then 'groups' else plan#>>'{route,regroup}' end));
  if not sportmap.valid_sport_assessment('running',assessment,'game') then return 'invalid'; end if;
  if plan=g.brief->'running' and assessment=g.sport_domain then return 'unchanged'; end if;

  insert into sportmap.game_schedule_history(game_id,revision,venue_id,starts_at,fee_minor,replaced_at,sport_domain)
    values(g.id,g.schedule_revision,g.venue_id,g.starts_at,g.fee_minor,changed_at,g.sport_domain);
  update sportmap.games x set brief=jsonb_set(x.brief,'{running}',plan),sport_domain=assessment,schedule_revision=g.schedule_revision+1,
    game_choices=case when x.game_choices?'format' then jsonb_set(x.game_choices,'{format}',to_jsonb(format_id)) else x.game_choices end
    where x.id=g.id;
  update sportmap.participations p
    set status=case when p.status in ('confirmed','needs_reconfirmation') then 'needs_reconfirmation' else 'schedule_changed' end,
      offer_expires_at=case when p.status in ('confirmed','needs_reconfirmation') then least(g.starts_at,changed_at+interval '24 hours') end
    where p.game_id=g.id and p.status in ('pending','confirmed','needs_reconfirmation','waitlisted','offered');
  insert into sportmap.session_write_receipts values(actor,request_id,payload,'rescheduled');
  return 'rescheduled';
end
$$;

create table sportmap.activity_early_departures (
  game_id text not null references sportmap.games on delete cascade,
  player_id uuid not null references auth.users on delete cascade,
  revision integer not null check(revision>=0),
  reported_at timestamptz not null default clock_timestamp(),
  primary key(game_id,player_id,revision)
);
alter table sportmap.activity_early_departures enable row level security;
revoke all on sportmap.activity_early_departures from public,anon,authenticated,sportmap_discovery_reader;

alter table sportmap.user_notifications drop constraint user_notifications_kind_check;
alter table sportmap.user_notifications add constraint user_notifications_kind_check
  check (kind in ('reminder','direct_message','game_message','intent_converted','attendance','report_reviewed',
    'team_invite','team_match','pickleball_pair_released','activity_left_early'));

create function sportmap.activity_can_report_departure(g sportmap.games,actor uuid)
returns boolean language sql stable set search_path='' as $$
  select sportmap.is_activity_session(g) and g.host_user_id is not null
    and g.starts_at<=now() and g.starts_at>now()-interval '1 day' and g.completed_at is null and g.status='open'
    and exists(select from sportmap.venues v join sportmap.cities c on c.id=v.city_id
      join sportmap.countries co on co.code=c.country_code where v.id=g.venue_id and v.is_public and co.core_features_enabled)
    and exists(select from sportmap.participations p where p.game_id=g.id and p.player_id=actor and p.status='confirmed')
    and not sportmap.group_blocked(actor,g.host_user_id)
$$;

create function public.sportmap_activity_departures(target_game text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('revision',g.schedule_revision,'canReport',sportmap.activity_can_report_departure(g,auth.uid()),
    'reported',own.reported_at,'timeZone',c.time_zone,'reports',case when g.host_user_id=auth.uid() then (
      select coalesce(jsonb_agg(jsonb_build_object('reportedAt',d.reported_at,'name',coalesce(nullif(p.display_name,''),'Người tham gia'))
        order by d.reported_at,d.player_id),'[]'::jsonb)
      from sportmap.activity_early_departures d
      left join sportmap.player_profiles p on p.user_id=d.player_id and sportmap.aa_public_recipient(auth.uid(),p.id)=p.user_id
      where d.game_id=g.id and d.revision=g.schedule_revision and not sportmap.group_blocked(auth.uid(),d.player_id)
    ) else '[]'::jsonb end)
  from sportmap.games g
  join sportmap.venues v on v.id=g.venue_id and v.is_public
  join sportmap.cities c on c.id=v.city_id
  join sportmap.countries co on co.code=c.country_code and co.core_features_enabled
  left join sportmap.activity_early_departures own on own.game_id=g.id and own.revision=g.schedule_revision and own.player_id=auth.uid()
  where g.id=target_game and sportmap.is_activity_session(g)
    and g.starts_at<=now() and g.status in ('open','closed') and sportmap.guest_seats_enabled(g)
    and public.sportmap_account_access() and not sportmap.group_blocked(auth.uid(),g.host_user_id)
    and (g.host_user_id=auth.uid() or exists(
      select from sportmap.participations p where p.game_id=g.id and p.player_id=auth.uid() and p.status='confirmed'))
$$;

create function public.sportmap_report_activity_departure(target_game text,expected_revision integer)
returns text language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); g sportmap.games%rowtype;
begin
  if not public.sportmap_account_access() then return 'unavailable'; end if;
  select * into g from sportmap.games x where x.id=target_game for update;
  if not found or not sportmap.guest_seats_enabled(g) or not sportmap.activity_can_report_departure(g,actor)
  then return 'unavailable'; end if;
  if g.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  insert into sportmap.activity_early_departures(game_id,player_id,revision) values(g.id,actor,g.schedule_revision)
    on conflict do nothing;
  if found then
    insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
    values(g.host_user_id,'activity_left_early','/games/'||g.id||'/attendance',
      'departure:'||g.id||':'||g.schedule_revision||':'||actor) on conflict do nothing;
  end if;
  return 'saved';
end
$$;

revoke all on function public.sportmap_editable_running_plan(text),public.sportmap_change_running_plan(text,integer,uuid,text,jsonb),
  sportmap.activity_can_report_departure(sportmap.games,uuid),public.sportmap_activity_departures(text),
  public.sportmap_report_activity_departure(text,integer)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_editable_running_plan(text),public.sportmap_change_running_plan(text,integer,uuid,text,jsonb),
  public.sportmap_activity_departures(text),public.sportmap_report_activity_departure(text,integer) to authenticated;
notify pgrst,'reload schema';
