create function public.sportmap_editable_tennis_courts(target_game text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('courts',g.brief->'tennis'->'courts','duration',(g.brief->>'duration')::integer,
    'format',g.sport_domain->>'formatId','revision',g.schedule_revision,'simultaneous',c.simultaneous,
    'participantLimit',c.participant_limit,'fourth',g.brief->'tennis'->>'recruitment'='fill-fourth')
  from sportmap.games g join sportmap.session_capacity c on c.game_id=g.id
  where g.id=target_game and g.host_user_id=auth.uid() and g.brief?'tennis' and g.status='open'
    and g.starts_at>now() and public.sportmap_account_access() and sportmap.guest_seats_enabled(g)
$$;

create function public.sportmap_change_tennis_courts(
  target_game text,expected_revision integer,request_id uuid,courts jsonb,slot_duration integer,playing integer
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  game sportmap.games%rowtype;
  capacity sportmap.session_capacity%rowtype;
  receipt sportmap.session_write_receipts%rowtype;
  plan jsonb;
  new_brief jsonb;
  tick timestamptz;
  fingerprint bytea;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if request_id is null or not sportmap.valid_court_labels(courts) or playing is null or playing<1
    or slot_duration is null or slot_duration not between 15 and 720 then return 'invalid'; end if;
  fingerprint:=sha256(convert_to(jsonb_build_array('tennis-courts',target_game,expected_revision,courts,slot_duration,playing)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select * into game from sportmap.games g where g.id=target_game for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  if not (game.brief?'tennis') or not sportmap.guest_seats_enabled(game) then return 'unavailable'; end if;
  select * into receipt from sportmap.session_write_receipts r
    where r.actor_id=actor and r.request_id=sportmap_change_tennis_courts.request_id;
  if found then return case when receipt.fingerprint=fingerprint then receipt.outcome else 'invalid' end; end if;
  tick:=clock_timestamp();
  if game.status<>'open' or game.starts_at<=tick then return 'unavailable'; end if;
  if game.schedule_revision is distinct from expected_revision then return 'stale'; end if;
  select * into strict capacity from sportmap.session_capacity c where c.game_id=game.id;
  plan:=jsonb_set(game.brief->'tennis','{courts}',courts);
  if not sportmap.valid_tennis_plan(plan)
    or playing>least(capacity.participant_limit,sportmap.badminton_plan_limit(plan,game.sport_domain->>'formatId'))
    or plan->>'recruitment'='fill-fourth' and playing<>4 then return 'invalid'; end if;
  new_brief:=jsonb_set(jsonb_set(game.brief,'{tennis}',plan),'{duration}',to_jsonb(slot_duration));
  if game.brief=new_brief and capacity.simultaneous=playing then return 'unchanged'; end if;

  insert into sportmap.game_schedule_history(game_id,revision,venue_id,starts_at,fee_minor,replaced_at,sport_domain)
    values(game.id,game.schedule_revision,game.venue_id,game.starts_at,game.fee_minor,tick,game.sport_domain);
  update sportmap.session_capacity c set simultaneous=playing where c.game_id=game.id;
  update sportmap.games g set brief=new_brief,schedule_revision=g.schedule_revision+1 where g.id=game.id;
  update sportmap.participations
    set status=case when status in ('confirmed','needs_reconfirmation') then 'needs_reconfirmation' else 'schedule_changed' end,
      offer_expires_at=case when status in ('confirmed','needs_reconfirmation') then least(game.starts_at,tick+interval '24 hours') end
    where game_id=game.id and status in ('confirmed','needs_reconfirmation','pending','waitlisted','offered');
  insert into sportmap.session_write_receipts values(actor,request_id,fingerprint,'rescheduled');
  return 'rescheduled';
end
$$;

revoke all on function public.sportmap_editable_tennis_courts(text),public.sportmap_change_tennis_courts(text,integer,uuid,jsonb,integer,integer)
  from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_editable_tennis_courts(text),public.sportmap_change_tennis_courts(text,integer,uuid,jsonb,integer,integer)
  to authenticated;
notify pgrst,'reload schema';
