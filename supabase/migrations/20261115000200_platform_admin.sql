create table sportmap.administrators(user_id uuid primary key references auth.users on delete cascade, granted_at timestamptz not null default now());
create table sportmap.admin_invitations(email text primary key check(email=lower(email)), expires_at timestamptz not null);
create table sportmap.account_restrictions(user_id uuid primary key references auth.users on delete cascade, reason text not null, updated_at timestamptz not null default now());
create table sportmap.admin_audit(id bigint generated always as identity primary key, actor uuid references auth.users on delete set null, operation text not null, target text not null, reason text not null, created_at timestamptz not null default now());
alter table sportmap.administrators enable row level security;
alter table sportmap.admin_invitations enable row level security;
alter table sportmap.account_restrictions enable row level security;
alter table sportmap.admin_audit enable row level security;
revoke all on sportmap.administrators,sportmap.admin_invitations,sportmap.account_restrictions,sportmap.admin_audit from public,anon,authenticated;

create function public.sportmap_account_access() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and not exists(select from sportmap.account_restrictions where user_id=auth.uid())
$$;
create function public.sportmap_is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from sportmap.administrators where user_id=auth.uid()) and public.sportmap_account_access()
$$;
create function public.sportmap_claim_admin_invitation() returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); invitation text;
begin
 if actor is null or not public.sportmap_account_access() then return false; end if;
 if public.sportmap_is_admin() then return true; end if;
 select i.email into invitation from sportmap.admin_invitations i join auth.users u on lower(u.email)=i.email
 where u.id=actor and u.email_confirmed_at is not null and i.expires_at>now() for update of i;
 if not found then return false; end if;
 insert into sportmap.administrators(user_id) values(actor) on conflict do nothing;
 insert into sportmap.moderators(user_id,country_code) select actor,code from sportmap.countries where core_features_enabled on conflict do nothing;
 delete from sportmap.admin_invitations where email=invitation;
 insert into sportmap.admin_audit(actor,operation,target,reason) values(actor,'claim_admin',actor::text,'Verified owner claimed operator invitation');
 return true;
end $$;

create function public.sportmap_admin_panel(section text default 'overview',query_text text default '',page_number integer default 1)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare rows jsonb; term text:=left(coalesce(query_text,''),100); skip integer:=(greatest(1,least(coalesce(page_number,1),1000))-1)*25;
begin
 if not public.sportmap_is_admin() then raise insufficient_privilege using message='Admin access required'; end if;
 if section='overview' then return jsonb_build_object('users',(select count(*) from auth.users),'games',(select count(*) from sportmap.games),'reports',(select count(*) from sportmap.safety_reports where status='pending'),'restricted',(select count(*) from sportmap.account_restrictions));
 elsif section='users' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select u.id,u.email,u.email_confirmed_at is not null as verified,exists(select from sportmap.administrators a where a.user_id=u.id) as admin,
 exists(select from sportmap.account_restrictions r where r.user_id=u.id) as restricted,
 coalesce((select jsonb_agg(m.country_code order by m.country_code) from sportmap.moderators m where m.user_id=u.id),'[]') as countries
 from auth.users u where term='' or position(lower(term) in lower(coalesce(u.email,'')||u.id::text))>0 order by u.id limit 25 offset skip) x;
 elsif section='games' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select g.id,g.title_vi as title,g.status,g.schedule_revision as revision,g.starts_at,v.name as venue
 from sportmap.games g join sportmap.venues v on v.id=g.venue_id
 where term='' or position(lower(term) in lower(g.title_vi||g.id||v.name))>0 order by g.starts_at desc,g.id limit 25 offset skip) x;
 elsif section='venues' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select v.id,v.name,v.is_public from sportmap.venues v
 where (v.is_public or exists(select from sportmap.admin_audit a where a.operation='hide_venue' and a.target=v.id))
 and (term='' or position(lower(term) in lower(v.name||v.id))>0) order by v.id limit 25 offset skip) x;
 elsif section='audit' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select a.id,a.actor,a.operation,a.target,a.reason,a.created_at from sportmap.admin_audit a
 where term='' or position(lower(term) in lower(a.operation||a.target||a.reason))>0 order by a.id desc limit 25 offset skip) x;
 else return null; end if;
 return jsonb_build_object('rows',rows,'page',greatest(1,least(coalesce(page_number,1),1000)), 'countries',(select jsonb_agg(code order by code) from sportmap.countries where core_features_enabled));
end $$;

create function public.sportmap_admin_change(operation text,target text,reason text,country text default 'VN',expected_revision integer default null)
returns text language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); person uuid; game sportmap.games%rowtype; venue sportmap.venues%rowtype; changed integer;
begin
 if not public.sportmap_is_admin() then return 'forbidden'; end if;
 if char_length(trim(coalesce(reason,''))) not between 10 and 300 or char_length(coalesce(target,'')) not between 1 and 80 then return 'invalid'; end if;
 if operation in ('suspend_user','restore_user','grant_moderator','revoke_moderator') then
   if target !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then return 'invalid'; end if;
   person:=target::uuid;
   perform 1 from auth.users where id=person for update;
   if not found then return 'unavailable'; end if;
   if person=actor or exists(select from sportmap.administrators where user_id=person) then return 'protected'; end if;
   if operation='suspend_user' then
     insert into sportmap.account_restrictions(user_id,reason) values(person,trim(reason)) on conflict do nothing;
     get diagnostics changed=row_count;
     update sportmap.player_profiles set visible=false where user_id=person;
     delete from sportmap.ready_radar where user_id=person;
   elsif operation='restore_user' then delete from sportmap.account_restrictions where user_id=person;get diagnostics changed=row_count;
   else
     if not exists(select from sportmap.countries where code=country and core_features_enabled) then return 'invalid'; end if;
     if operation='grant_moderator' then insert into sportmap.moderators(user_id,country_code) values(person,country) on conflict do nothing;
     else delete from sportmap.moderators where user_id=person and country_code=country; end if;
     get diagnostics changed=row_count;
   end if;
 elsif operation='cancel_game' then
   select * into game from sportmap.games where id=target for update;
   if not found then return 'unavailable'; end if;
   if game.schedule_revision is distinct from expected_revision then return 'stale'; end if;
   if game.status='cancelled' then return 'saved'; end if;
   if game.status not in ('open','closed') or game.starts_at<=now() then return 'unavailable'; end if;
   update sportmap.games set status='cancelled',cancellation_reason='other' where id=target; changed:=1;
 elsif operation in ('hide_venue','restore_venue') then
   select * into venue from sportmap.venues where id=target for update;
   if not found then return 'unavailable'; end if;
   if operation='hide_venue' then
     if not venue.is_public then return 'saved'; end if;
     if exists(select from sportmap.games where venue_id=target and status in ('open','closed') and starts_at>now()) then return 'conflict'; end if;
   else
     if venue.is_public then return 'saved'; end if;
     if not exists(select from sportmap.admin_audit a where a.operation='hide_venue' and a.target=venue.id) then return 'forbidden'; end if;
   end if;
   update sportmap.venues set is_public=(operation='restore_venue') where id=target;changed:=1;
 else return 'invalid'; end if;
 if changed>0 then insert into sportmap.admin_audit(actor,operation,target,reason) values(actor,operation,target,trim(reason)); end if;
 return 'saved';
end $$;

create function public.sportmap_pre_request() returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and not public.sportmap_account_access()
 and ltrim(coalesce(current_setting('request.path',true),''),'/') not in ('rpc/sportmap_account_access','rpc/sportmap_delete_my_account')
 then raise insufficient_privilege using message='SportMap account restricted'; end if;
end $$;
create function sportmap.protect_last_admin() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid()=old.id and exists(select from sportmap.administrators where user_id=old.id) then
   perform pg_advisory_xact_lock(hashtextextended('sportmap:admin-transfer',0));
   if (select count(*) from sportmap.administrators)<=1 then raise check_violation using message='Transfer platform administration before deleting the last administrator'; end if;
 end if;
 return old;
end $$;
create trigger sportmap_protect_last_admin before delete on auth.users for each row execute function sportmap.protect_last_admin();
revoke all on function sportmap.protect_last_admin() from public,anon,authenticated;
revoke all on function public.sportmap_account_access(),public.sportmap_is_admin(),public.sportmap_claim_admin_invitation(),public.sportmap_admin_panel(text,text,integer),public.sportmap_admin_change(text,text,text,text,integer),public.sportmap_pre_request() from public,anon,authenticated;
grant execute on function public.sportmap_account_access(),public.sportmap_is_admin(),public.sportmap_claim_admin_invitation(),public.sportmap_admin_panel(text,text,integer),public.sportmap_admin_change(text,text,text,text,integer),public.sportmap_pre_request() to authenticated;
grant execute on function public.sportmap_pre_request() to anon,service_role;
do $$
declare hook text;
begin
 if exists(select from pg_roles where rolname='authenticator') then
   select split_part(s,'=',2) into hook from pg_roles r cross join lateral unnest(r.rolconfig) s where r.rolname='authenticator' and s like 'pgrst.db_pre_request=%';
   if hook is not null and hook<>'' and hook<>'public.sportmap_pre_request' then raise exception 'Existing pre-request hook requires integration'; end if;
   alter role authenticator set pgrst.db_pre_request='public.sportmap_pre_request';
 end if;
end $$;
notify pgrst,'reload config';
notify pgrst,'reload schema';
