create function public.sportmap_editable_swimming_pool_plan(target_game text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('revision',g.schedule_revision,'plan',g.brief->'swimming','format',g.sport_domain->>'formatId')
  from sportmap.games g where g.id=target_game and g.sport_id='swimming' and g.brief?'swimming'
    and g.host_user_id=auth.uid() and g.status='open' and g.starts_at>now()
    and public.sportmap_account_access() and sportmap.guest_seats_enabled(g)
$$;

create function public.sportmap_change_swimming_pool_plan(target_game text,expected_revision integer,request_id uuid,format_id text,plan jsonb)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  receipt sportmap.session_write_receipts%rowtype;
  changed_at timestamptz:=clock_timestamp();
  assessment jsonb:=sportmap.pool_assessment(plan,format_id);
  payload bytea:=sha256(convert_to(jsonb_build_array('swimming-pool-plan',target_game,expected_revision,format_id,plan)::text,'UTF8'));
begin
  if not public.sportmap_account_access() then return 'unavailable'; end if;
  if request_id is null or not sportmap.valid_swimming_pool_plan(plan)
    or not sportmap.swimming_assessment_matches(plan,assessment)
    or not sportmap.valid_sport_assessment('swimming',assessment,'game') then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select * into g from sportmap.games x where x.id=target_game for update;
  if not found or g.host_user_id is distinct from actor or not(g.brief?'swimming') or not sportmap.guest_seats_enabled(g)
    then return 'unavailable'; end if;
  select * into receipt from sportmap.session_write_receipts r where r.actor_id=actor and r.request_id=sportmap_change_swimming_pool_plan.request_id;
  if found then return case when receipt.fingerprint=payload then receipt.outcome else 'invalid' end; end if;
  if g.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  if g.status<>'open' or g.starts_at<=changed_at then return 'unavailable'; end if;
  if plan->>'program' is distinct from g.brief#>>'{swimming,program}' then return 'invalid'; end if;
  if plan=g.brief->'swimming' and assessment=g.sport_domain then return 'unchanged'; end if;

  if plan->>'program'='lane' and exists(
    select from jsonb_array_elements(plan->'groups') choice where choice->>'quota' is not null
      and (choice->>'quota')::integer<(
        select count(*) from sportmap.activity_group_selections s join sportmap.participations p
          on p.game_id=s.game_id and p.player_id=s.player_id
        where s.game_id=g.id and s.group_id=(choice->>'id')::uuid
          and (p.status='confirmed' or p.status='needs_reconfirmation' and p.offer_expires_at>changed_at)
      )
  ) then return 'full'; end if;

  insert into sportmap.game_schedule_history(game_id,revision,venue_id,starts_at,fee_minor,replaced_at,sport_domain)
    values(g.id,g.schedule_revision,g.venue_id,g.starts_at,g.fee_minor,changed_at,g.sport_domain);
  update sportmap.games x set brief=jsonb_set(x.brief,'{swimming}',plan),sport_domain=assessment,schedule_revision=g.schedule_revision+1,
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

revoke all on function public.sportmap_editable_swimming_pool_plan(text),
  public.sportmap_change_swimming_pool_plan(text,integer,uuid,text,jsonb) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_editable_swimming_pool_plan(text),
  public.sportmap_change_swimming_pool_plan(text,integer,uuid,text,jsonb) to authenticated;
notify pgrst,'reload schema';
