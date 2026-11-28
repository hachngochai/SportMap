create table sportmap.attendance_cases (
  id uuid primary key,
  game_id text not null references sportmap.games on delete cascade,
  reporter_id uuid references auth.users on delete set null,
  kind text not null check(kind in ('disputed','host-absent')),
  note text not null check(char_length(note)<=250),
  host_present boolean,
  player_present boolean,
  reviewed_by uuid references auth.users on delete set null,
  resolution text check(resolution in ('void','dismissed')),
  review_note text check(char_length(review_note)<=250),
  resolved_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  unique(game_id,reporter_id,kind),
  check((resolution is null)=(resolved_at is null) and (resolution is null)=(review_note is null))
);
create index attendance_case_queue on sportmap.attendance_cases(created_at,id) where resolution is null;
create index attendance_case_trust on sportmap.attendance_cases(game_id,kind,resolution,reporter_id);
alter table sportmap.attendance_cases enable row level security;
revoke all on sportmap.attendance_cases from public,anon,authenticated,sportmap_discovery_reader;

alter table sportmap.user_notifications drop constraint user_notifications_kind_check;
alter table sportmap.user_notifications add constraint user_notifications_kind_check
  check(kind in ('reminder','direct_message','game_message','intent_converted','attendance','report_reviewed',
    'team_invite','team_match','pickleball_pair_released','activity_left_early','cycling_review_requested','cycling_review_decided',
    'session_expense_changed','session_expense_disputed','group_schedule_changed','group_occurrence_published',
    'group_ownership_offered','group_ownership_accepted','group_ownership_closed','group_owner_deleted',
    'game_ownership_offered','game_ownership_changed','game_ownership_closed','attendance_case_resolved'));

create function sportmap.attendance_review_enabled(g sportmap.games) returns boolean
language sql stable set search_path='' as $$
  select exists(select from sportmap.venues v join sportmap.cities c on c.id=v.city_id
    join sportmap.countries co on co.code=c.country_code and co.core_features_enabled and co.session_locations_enabled
    where v.id=g.venue_id and v.is_public)
$$;

create function public.sportmap_attendance_case_status(target_game text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('canReport',g.starts_at<=now() and g.starts_at>=now()-interval '7 days',
    'disputed',g.completed_at is not null and a.host_present is not null and a.player_present is not null
      and a.host_present<>a.player_present,
    'cases',(select coalesce(jsonb_agg(jsonb_build_object('kind',k.kind,'resolution',k.resolution,
      'reviewNote',k.review_note) order by k.created_at,k.id),'[]'::jsonb)
      from sportmap.attendance_cases k where k.game_id=g.id and k.reporter_id=auth.uid()))
  from sportmap.games g join sportmap.participations p on p.game_id=g.id and p.player_id=auth.uid() and p.status='confirmed'
  left join sportmap.attendance a on a.game_id=g.id and a.player_id=p.player_id
  where g.id=target_game and g.status in ('open','closed') and public.sportmap_account_access()
    and sportmap.attendance_review_enabled(g)
$$;

create function public.sportmap_file_attendance_case(target_game text,request_id uuid,case_kind text,note text)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  g sportmap.games%rowtype;
  old sportmap.attendance_cases%rowtype;
  marks sportmap.attendance%rowtype;
begin
  if not public.sportmap_account_access() then return 'unavailable'; end if;
  if request_id is null or case_kind is null or case_kind not in ('disputed','host-absent')
    or not sportmap.valid_outdoor_text(to_jsonb(note),250,5) then return 'invalid'; end if;
  select * into g from sportmap.games x where x.id=target_game for update;
  if not found or not sportmap.attendance_review_enabled(g) or g.status not in ('open','closed')
    or not exists(select from sportmap.participations p where p.game_id=g.id and p.player_id=actor and p.status='confirmed')
    then return 'unavailable'; end if;
  select * into old from sportmap.attendance_cases k where k.game_id=g.id and k.reporter_id=actor and k.kind=case_kind;
  if found then return case when old.id=request_id and old.note=sportmap_file_attendance_case.note then 'saved' else 'already_filed' end; end if;
  if g.starts_at>clock_timestamp() or g.starts_at<clock_timestamp()-interval '7 days' then return 'unavailable'; end if;
  select * into marks from sportmap.attendance a where a.game_id=g.id and a.player_id=actor;
  if case_kind='disputed' and (g.completed_at is null or marks.host_present is null or marks.player_present is null
    or marks.host_present=marks.player_present) then return 'unavailable'; end if;
  insert into sportmap.attendance_cases(id,game_id,reporter_id,kind,note,host_present,player_present)
    values(request_id,g.id,actor,case_kind,note,marks.host_present,marks.player_present) on conflict(id) do nothing;
  return case when found then 'saved' else 'invalid' end;
end
$$;

create function public.sportmap_attendance_case_queue()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(q.item order by q.created_at,q.id),'[]'::jsonb)
  from (
    select k.id,k.created_at,jsonb_build_object('id',k.id,'game',g.id,'title',g.title_vi,
      'kind',k.kind,'note',k.note,'host',k.host_present,'player',k.player_present,'createdAt',k.created_at) item
    from sportmap.attendance_cases k join sportmap.games g on g.id=k.game_id
    join sportmap.venues v on v.id=g.venue_id join sportmap.cities c on c.id=v.city_id
    join sportmap.countries co on co.code=c.country_code and co.core_features_enabled and co.session_locations_enabled
    join sportmap.moderators m on m.country_code=co.code and m.user_id=auth.uid()
    where k.resolution is null and public.sportmap_account_access()
      and auth.uid() is distinct from g.host_user_id and auth.uid() is distinct from k.reporter_id
    order by k.created_at,k.id limit 50
  ) q
$$;

create function public.sportmap_review_attendance_case(case_id uuid,decision text,note text)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  entry sportmap.attendance_cases%rowtype;
begin
  if not public.sportmap_account_access() then return 'unavailable'; end if;
  if decision is null or decision not in ('void','dismissed') or not sportmap.valid_outdoor_text(to_jsonb(note),250,5)
    then return 'invalid'; end if;
  select k.* into entry from sportmap.attendance_cases k join sportmap.games g on g.id=k.game_id
    join sportmap.venues v on v.id=g.venue_id join sportmap.cities c on c.id=v.city_id
    join sportmap.countries co on co.code=c.country_code and co.core_features_enabled and co.session_locations_enabled
    join sportmap.moderators m on m.country_code=co.code and m.user_id=actor
    where k.id=case_id and actor is distinct from g.host_user_id and actor is distinct from k.reporter_id for update of k;
  if not found then return 'unavailable'; end if;
  if entry.resolution is not null then
    return case when entry.resolution=decision and entry.review_note=note and entry.reviewed_by=actor then 'saved' else 'stale' end;
  end if;
  update sportmap.attendance_cases k set resolution=decision,reviewed_by=actor,
    review_note=sportmap_review_attendance_case.note,resolved_at=clock_timestamp()
    where k.id=entry.id;
  if entry.reporter_id is not null then
    insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
      values(entry.reporter_id,'attendance_case_resolved','/games/'||entry.game_id||'/attendance#attendance-review',
      'attendance-case:'||entry.id) on conflict do nothing;
  end if;
  return 'saved';
end
$$;

create or replace function sportmap.trust_summary(actor uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  with agreed as (
    select distinct on (g.completed_by_key,(g.starts_at at time zone c.time_zone)::date)
      a.host_present,g.starts_at,g.id
    from sportmap.attendance a join sportmap.games g on g.id=a.game_id
    join sportmap.venues v on v.id=g.venue_id join sportmap.cities c on c.id=v.city_id
    join sportmap.countries co on co.code=c.country_code and co.core_features_enabled
    where a.player_id=actor and g.completed_at is not null and g.completed_by_key is not null and g.status<>'cancelled'
      and a.host_present is not null and a.host_present=a.player_present
      and not exists(select from sportmap.attendance_cases k where k.game_id=g.id
        and ((k.reporter_id=actor and (k.resolution is null or k.resolution='void'))
          or (k.kind='host-absent' and k.resolution='void')))
    order by g.completed_by_key,(g.starts_at at time zone c.time_zone)::date,g.starts_at,g.id
  )
  select jsonb_build_object('attended',count(*) filter(where host_present),'absent',count(*) filter(where not host_present),
    'score',case when count(*)>=3 then round(100.0*count(*) filter(where host_present)/count(*)) end)
  from agreed
$$;

create function sportmap.redact_deleted_attendance_reporter() returns trigger language plpgsql set search_path='' as $$
begin
  new.note:='';
  return new;
end
$$;
create trigger redact_deleted_attendance_reporter before update of reporter_id on sportmap.attendance_cases
for each row when(old.reporter_id is not null and new.reporter_id is null)
execute function sportmap.redact_deleted_attendance_reporter();

revoke all on function sportmap.attendance_review_enabled(sportmap.games),
  public.sportmap_attendance_case_status(text),public.sportmap_file_attendance_case(text,uuid,text,text),
  public.sportmap_attendance_case_queue(),public.sportmap_review_attendance_case(uuid,text,text),
  sportmap.redact_deleted_attendance_reporter() from public,anon,authenticated,sportmap_discovery_reader;
grant execute on function public.sportmap_attendance_case_status(text),public.sportmap_file_attendance_case(text,uuid,text,text),
  public.sportmap_attendance_case_queue(),public.sportmap_review_attendance_case(uuid,text,text) to authenticated;
notify pgrst,'reload schema';
