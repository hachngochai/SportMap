-- Keep a snapshot with the actual previously offered terms for any kind of
-- schedule revision. The game brief remains the single current fee contract.
alter table sportmap.game_schedule_history add column brief jsonb;
alter table sportmap.session_write_receipts drop constraint session_write_receipts_outcome_check;
alter table sportmap.session_write_receipts add constraint session_write_receipts_outcome_check
  check(outcome in ('created','rescheduled','unchanged','corrected'));

create function sportmap.snapshot_session_revision() returns trigger
language plpgsql set search_path='' as $$
begin
  select g.brief, sportmap.session_capacity_facts(g.id) into new.brief, new.session_capacity
    from sportmap.games g where g.id=new.game_id;
  return new;
end
$$;
revoke all on function sportmap.snapshot_session_revision() from public,anon,authenticated,sportmap_discovery_reader;
create trigger snapshot_session_revision before insert on sportmap.game_schedule_history
for each row execute function sportmap.snapshot_session_revision();

create function sportmap.session_terms(game sportmap.games) returns jsonb
language sql immutable set search_path='' as $$
  select jsonb_build_object('title',game.title_vi,'description',game.description,'fee',
    jsonb_strip_nulls(jsonb_build_object('cost',coalesce(game.brief->>'cost','unknown'),
      'amount',game.brief->'amount','unit',game.brief->'unit')))
$$;
revoke all on function sportmap.session_terms(sportmap.games) from public,anon,authenticated,sportmap_discovery_reader;

create function public.sportmap_session_terms(target_game text) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('terms',sportmap.session_terms(g),'revision',g.schedule_revision)
  from sportmap.games g where g.id=target_game and g.host_user_id=auth.uid()
    and g.status='open' and g.starts_at>now()
    and public.sportmap_account_access() and sportmap.guest_seats_enabled(g)
$$;
revoke all on function public.sportmap_session_terms(text) from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_session_terms(text) to authenticated;

create function public.sportmap_update_session_terms(
  target_game text, expected_revision integer, request_id uuid, expected_terms jsonb, terms jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  game sportmap.games%rowtype;
  previous sportmap.session_write_receipts%rowtype;
  current_terms jsonb;
  next_brief jsonb;
  title text := btrim(terms->>'title');
  next_description text := btrim(replace(replace(terms->>'description',chr(13)||chr(10),chr(10)),chr(13),chr(10)));
  impact boolean;
  outcome text;
  tick timestamptz := clock_timestamp();
  fingerprint bytea;
begin
  if not public.sportmap_account_access() then return 'forbidden'; end if;
  if request_id is null or jsonb_typeof(terms) is distinct from 'object'
    or jsonb_typeof(expected_terms) is distinct from 'object'
    or octet_length(terms::text)>4000 or octet_length(expected_terms::text)>4000
    or terms - array['title','description','fee'] <> '{}'
    or jsonb_typeof(terms->'title') is distinct from 'string'
    or jsonb_typeof(terms->'description') is distinct from 'string'
    or jsonb_typeof(terms->'fee') is distinct from 'object'
    or (terms->'fee') - array['cost','amount','unit'] <> '{}'
    or jsonb_typeof(terms#>'{fee,cost}') is distinct from 'string'
    or char_length(title) not between 3 and 96 or title ~ '[[:cntrl:]]'
    or not sportmap.valid_game_description(title) or not sportmap.valid_game_description(next_description)
  then return 'invalid'; end if;
  fingerprint := sha256(convert_to(jsonb_build_array('terms',target_game,expected_revision,expected_terms,terms)::text,'UTF8'));

  perform pg_advisory_xact_lock(hashtextextended('sportmap:session-write:'||actor||':'||request_id,0));
  select * into game from sportmap.games where id=target_game for update;
  if not found or game.host_user_id is distinct from actor then return 'forbidden'; end if;
  if not sportmap.guest_seats_enabled(game) then return 'unavailable'; end if;
  select * into previous from sportmap.session_write_receipts r
    where r.actor_id=actor and r.request_id=sportmap_update_session_terms.request_id;
  if found then return case when previous.fingerprint=fingerprint then previous.outcome else 'invalid' end; end if;
  if game.status<>'open' or game.starts_at<=tick then return 'unavailable'; end if;
  current_terms:=sportmap.session_terms(game);
  if game.schedule_revision is distinct from expected_revision or current_terms is distinct from expected_terms
  then return 'stale'; end if;

  impact:=(current_terms->'fee') is distinct from (terms->'fee');
  if not impact and title=game.title_vi and next_description=game.description then return 'unchanged'; end if;
  next_brief := case when impact then (game.brief - array['cost','amount','unit']) || (terms->'fee') else game.brief end;
  if not sportmap.valid_session_brief(game.sport_id,next_brief) then return 'invalid'; end if;

  if impact then
    insert into sportmap.game_schedule_history(game_id,revision,venue_id,starts_at,fee_minor,replaced_at,sport_domain)
      values(game.id,game.schedule_revision,game.venue_id,game.starts_at,game.fee_minor,tick,game.sport_domain);
  end if;
  update sportmap.games set title_vi=title,title_en=case when title=game.title_vi then game.title_en else title end,
    description=next_description,brief=next_brief,
    schedule_revision=schedule_revision+case when impact then 1 else 0 end
    where id=game.id;
  if impact then
    update sportmap.participations
      set status=case when status in ('confirmed','needs_reconfirmation') then 'needs_reconfirmation' else 'schedule_changed' end,
        offer_expires_at=case when status in ('confirmed','needs_reconfirmation') then least(game.starts_at,tick+interval '24 hours') end
      where game_id=game.id and status in ('confirmed','needs_reconfirmation','pending','waitlisted','offered');
  end if;
  outcome:=case when impact then 'rescheduled' else 'corrected' end;
  insert into sportmap.session_write_receipts values(actor,request_id,fingerprint,outcome);
  return outcome;
end
$$;
revoke all on function public.sportmap_update_session_terms(text,integer,uuid,jsonb,jsonb)
from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_update_session_terms(text,integer,uuid,jsonb,jsonb) to authenticated;
notify pgrst, 'reload schema';
