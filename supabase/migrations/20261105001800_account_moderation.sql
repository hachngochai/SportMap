create table sportmap.moderators (
  user_id uuid not null references auth.users on delete cascade,
  country_code text not null references sportmap.countries,
  primary key (user_id,country_code)
);
alter table sportmap.moderators enable row level security;
alter table sportmap.safety_reports add column country_code text references sportmap.countries;

update sportmap.safety_reports r set country_code = c.country_code
from sportmap.games g join sportmap.venues v on v.id = g.venue_id join sportmap.cities c on c.id = v.city_id
where r.target_kind = 'game' and r.target_id = g.id;
update sportmap.safety_reports r set country_code = c.country_code
from sportmap.player_profiles p join sportmap.cities c on c.id = p.city_id
where r.target_kind = 'profile' and r.target_id = p.id::text;
update sportmap.safety_reports r set country_code = c.country_code
from sportmap.game_messages m join sportmap.games g on g.id = m.game_id
join sportmap.venues v on v.id = g.venue_id join sportmap.cities c on c.id = v.city_id
where r.target_kind = 'game_message' and r.target_id = m.id::text;
update sportmap.safety_reports r set country_code = c.country_code
from sportmap.player_messages m join sportmap.player_profiles p on p.user_id = m.sender_id
join sportmap.cities c on c.id = p.city_id
where r.target_kind = 'direct_message' and r.target_id = m.id::text;

create function public.sportmap_is_moderator()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select from sportmap.moderators m join sportmap.countries c on c.code = m.country_code
    where m.user_id = auth.uid() and c.core_features_enabled)
$$;
create function public.sportmap_moderation_queue()
returns table (id text,target_kind text,target_id text,reason text,evidence text,created_at timestamptz,status text)
language sql stable security definer set search_path = ''
as $$
  select r.id::text,r.target_kind,r.target_id,r.reason,r.evidence,r.created_at,r.status
  from sportmap.safety_reports r
  join sportmap.moderators m on m.country_code = r.country_code and m.user_id = auth.uid()
  join sportmap.countries c on c.code = m.country_code and c.core_features_enabled
  order by (r.status <> 'pending'),r.created_at,r.id limit 100
$$;
create function public.sportmap_resolve_report(report_id bigint,decision text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare report sportmap.safety_reports%rowtype;
begin
  if decision is null or decision not in ('reviewed','dismissed') then return 'invalid'; end if;
  select r.* into report from sportmap.safety_reports r
  join sportmap.moderators m on m.country_code = r.country_code and m.user_id = auth.uid()
  join sportmap.countries c on c.code = m.country_code and c.core_features_enabled
  where r.id = report_id for update of r;
  if not found then return 'forbidden'; end if;
  if report.status <> 'pending' then return case when report.status = decision then 'saved' else 'stale' end; end if;
  update sportmap.safety_reports set status = decision where id = report_id;
  insert into sportmap.user_notifications (recipient_id,kind,target_path,dedup_key)
  values (report.reporter_id,'report_reviewed','/notifications','report:' || report.id::text)
  on conflict do nothing;
  return 'saved';
end
$$;

create function public.sportmap_delete_my_account(confirmation text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); claims jsonb; issued text;
begin
  claims := nullif(current_setting('request.jwt.claims',true),'')::jsonb;
  issued := claims ->> 'iat';
  if issued is null or issued !~ '^[0-9]{1,12}$' then return 'reauth'; end if;
  if extract(epoch from clock_timestamp()) - issued::numeric not between -60 and 300 then return 'reauth'; end if;
  if actor is null or not exists (select from auth.users where id = actor) then return 'forbidden'; end if;
  if confirmation is distinct from 'DELETE' then return 'invalid'; end if;
  if not exists (select from sportmap.countries where core_features_enabled) then return 'unavailable'; end if;

  perform pg_advisory_xact_lock(hashtextextended('sportmap:create-game:' || actor::text,0));
  -- Lock hosted games in stable order, then let existing FK/slot triggers clean up.
  perform 1 from sportmap.games where host_user_id = actor order by id for update;
  update sportmap.games set status = 'cancelled',cancellation_reason = 'other'
  where host_user_id = actor and status in ('open','closed') and starts_at > now();
  update sportmap.games set description = '' where host_user_id = actor;

  -- Keep report categories for operations while removing the account's content evidence.
  update sportmap.safety_reports r set evidence = ''
  where (r.target_kind = 'profile' and r.target_id in (select p.id::text from sportmap.player_profiles p where p.user_id = actor))
    or (r.target_kind = 'game' and r.target_id in (select g.id from sportmap.games g where g.host_user_id = actor))
    or (r.target_kind = 'direct_message' and r.target_id in (select m.id::text from sportmap.player_messages m where m.sender_id = actor))
    or (r.target_kind = 'game_message' and r.target_id in (select m.id::text from sportmap.game_messages m where m.sender_id = actor));
  delete from sportmap.user_notifications n where n.target_path in (
    select '/players/chat/' || i.id::text from sportmap.player_invites i where actor in (i.sender_id,i.recipient_id)
  );
  delete from auth.users where id = actor;
  return 'deleted';
end
$$;

revoke all on function public.sportmap_is_moderator() from public,anon,authenticated;
grant execute on function public.sportmap_is_moderator() to authenticated;

revoke all on function public.sportmap_moderation_queue() from public,anon,authenticated;
grant execute on function public.sportmap_moderation_queue() to authenticated;

revoke all on function public.sportmap_resolve_report(bigint,text) from public,anon,authenticated;
grant execute on function public.sportmap_resolve_report(bigint,text) to authenticated;

revoke all on function public.sportmap_delete_my_account(text) from public,anon,authenticated;
grant execute on function public.sportmap_delete_my_account(text) to authenticated;
create or replace function public.sportmap_report_content(content_kind text, content_id text, report_reason text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  country_code text;
  evidence_text text;
begin
  if actor is null then return 'forbidden'; end if;
  if report_reason is null or report_reason not in ('harassment','spam','fraud','unsafe_location','incorrect_details','other')
    or content_kind is null or content_kind not in ('game','profile','direct_message','game_message')
    or content_id is null or char_length(content_id) not between 1 and 80
  then return 'invalid'; end if;

  if content_kind = 'profile' then
    if content_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return 'invalid'; end if;
    content_id := lower(content_id);
  elsif content_kind in ('direct_message','game_message') and content_id !~ '^[1-9][0-9]{0,17}$' then
    return 'invalid';
  end if;

  if content_kind = 'game' then
    select c.country_code, left(g.description,500) into country_code,evidence_text
    from sportmap.games g join sportmap.venues v on v.id = g.venue_id and v.is_public
    join sportmap.cities c on c.id = v.city_id
    where g.id = content_id and g.status in ('open','closed','cancelled') for share of g;
  elsif content_kind = 'profile' then
    select c.country_code, '' into country_code,evidence_text
    from sportmap.player_profiles p join sportmap.cities c on c.id = p.city_id
    where p.id = content_id::uuid and p.user_id <> actor and (p.visible or exists (
      select from sportmap.player_invites i where actor in (i.sender_id,i.recipient_id)
        and p.user_id in (i.sender_id,i.recipient_id)
    )) for share of p;
  elsif content_kind = 'direct_message' then
    select c.country_code,m.body into country_code,evidence_text
    from sportmap.player_messages m
    join sportmap.player_invites i on i.id = m.invite_id
    join sportmap.player_profiles p on p.user_id = m.sender_id
    join sportmap.cities c on c.id = p.city_id
    where m.id = content_id::bigint and m.sender_id <> actor
      and actor in (i.sender_id,i.recipient_id) and i.status in ('accepted','blocked') for share of m;
  elsif content_kind = 'game_message' then
    select c.country_code,m.body into country_code,evidence_text
    from sportmap.game_messages m join sportmap.games g on g.id = m.game_id
    join sportmap.venues v on v.id = g.venue_id
    join sportmap.cities c on c.id = v.city_id
    where m.id = content_id::bigint and m.sender_id <> actor and sportmap.can_read_game_chat(g.id,actor) for share of m;
  end if;
  if country_code is null or not exists (
    select from sportmap.countries co where co.code = country_code and co.safety_reports_enabled
  ) then return 'unavailable'; end if;

  perform pg_advisory_xact_lock(hashtextextended('sportmap:report:' || actor::text,0));
  if exists (select from sportmap.safety_reports r
    where r.reporter_id = actor and r.target_kind = content_kind and r.target_id = content_id and r.status = 'pending')
  then return 'saved'; end if;
  if (select count(*) from sportmap.safety_reports where reporter_id = actor and created_at > now() - interval '1 day') >= 5
    then return 'limited'; end if;
  insert into sportmap.safety_reports (reporter_id,target_kind,target_id,reason,evidence,country_code)
  values (actor,content_kind,content_id,report_reason,coalesce(evidence_text,''),country_code);
  return 'saved';
end
$$;

create index safety_reports_target_idx on sportmap.safety_reports (target_kind,target_id);
create function sportmap.redact_deleted_content()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare kind text;
begin
  kind := case tg_table_name when 'player_profiles' then 'profile'
    when 'player_messages' then 'direct_message' else 'game_message' end;
  update sportmap.safety_reports set evidence = '' where target_kind = kind and target_id = old.id::text;
  return old;
end
$$;
revoke all on function sportmap.redact_deleted_content() from public,anon,authenticated;
create trigger redact_profile before delete on sportmap.player_profiles for each row execute function sportmap.redact_deleted_content();
create trigger redact_direct_message before delete on sportmap.player_messages for each row execute function sportmap.redact_deleted_content();
create trigger redact_game_message before delete on sportmap.game_messages for each row execute function sportmap.redact_deleted_content();
