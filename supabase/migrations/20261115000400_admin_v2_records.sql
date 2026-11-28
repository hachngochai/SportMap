create function public.sportmap_admin_records_v2(section text default 'users',query_text text default '',page_number integer default 1,filter_value text default 'all',sort_order text default 'default')
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare rows jsonb; term text:=left(coalesce(query_text,''),100); skip integer:=(greatest(1,least(coalesce(page_number,1),1000))-1)*25;
begin
 if not public.sportmap_is_admin() then raise insufficient_privilege using message='Admin access required'; end if;
 if filter_value not in ('all','restricted','active','verified','unverified','admin','moderator','open','closed','cancelled','future','upcoming_open','public','hidden') then raise invalid_parameter_value; end if;
 if sort_order not in ('default','oldest','name') then raise invalid_parameter_value; end if;
 if section='overview' then return jsonb_build_object('users',(select count(*) from auth.users),'games',(select count(*) from sportmap.games),'reports',(select count(*) from sportmap.safety_reports where status='pending'),'restricted',(select count(*) from sportmap.account_restrictions));
 elsif section='users' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select u.id,u.email,u.email_confirmed_at is not null as verified,exists(select from sportmap.administrators a where a.user_id=u.id) as admin,
 exists(select from sportmap.account_restrictions r where r.user_id=u.id) as restricted,
 coalesce((select jsonb_agg(m.country_code order by m.country_code) from sportmap.moderators m where m.user_id=u.id),'[]') as countries
 from auth.users u where (term='' or position(lower(term) in lower(coalesce(u.email,'')||u.id::text))>0) and (filter_value='all' or (filter_value='restricted' and exists(select from sportmap.account_restrictions r where r.user_id=u.id)) or (filter_value='active' and not exists(select from sportmap.account_restrictions r where r.user_id=u.id)) or (filter_value='verified' and u.email_confirmed_at is not null) or (filter_value='unverified' and u.email_confirmed_at is null) or (filter_value='admin' and exists(select from sportmap.administrators a where a.user_id=u.id)) or (filter_value='moderator' and exists(select from sportmap.moderators m where m.user_id=u.id))) order by case when sort_order='name' then lower(u.email) end asc nulls last,u.id limit 26 offset skip) x;
 elsif section='games' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select g.id,g.title_vi as title,g.status,g.schedule_revision as revision,g.starts_at,v.name as venue
 from sportmap.games g join sportmap.venues v on v.id=g.venue_id
 where (term='' or position(lower(term) in lower(g.title_vi||g.id||v.name))>0) and (filter_value='all' or g.status=filter_value or (filter_value='future' and g.starts_at>now() and g.status in ('open','closed')) or (filter_value='upcoming_open' and g.starts_at>now() and g.status='open')) order by case when sort_order='name' then lower(g.title_vi) end asc,case when sort_order='oldest' then g.starts_at end asc,g.starts_at desc,g.id limit 26 offset skip) x;
 elsif section='venues' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select v.id,v.name,v.is_public from sportmap.venues v
 where (v.is_public or exists(select from sportmap.admin_audit a where a.operation='hide_venue' and a.target=v.id))
 and (term='' or position(lower(term) in lower(v.name||v.id))>0) and (filter_value='all' or (filter_value='public' and v.is_public) or (filter_value='hidden' and not v.is_public)) order by case when sort_order='name' then lower(v.name) end asc,v.id limit 26 offset skip) x;
 elsif section='audit' then
 select coalesce(jsonb_agg(x),'[]') into rows from (
 select a.id,a.actor,a.operation,a.target,a.reason,a.created_at from sportmap.admin_audit a
 where term='' or position(lower(term) in lower(a.operation||a.target||a.reason))>0 order by case when sort_order='oldest' then a.id end asc,a.id desc limit 26 offset skip) x;
 else return null; end if;
 return jsonb_build_object('rows',coalesce((select jsonb_agg(value order by ord) from jsonb_array_elements(rows) with ordinality x(value,ord) where ord<=25),'[]'),'has_more',jsonb_array_length(rows)>25,'page',greatest(1,least(coalesce(page_number,1),1000)), 'countries',(select jsonb_agg(code order by code) from sportmap.countries where core_features_enabled));
end $$;

revoke all on function public.sportmap_admin_records_v2(text,text,integer,text,text) from public,anon,authenticated;
grant execute on function public.sportmap_admin_records_v2(text,text,integer,text,text) to authenticated;

notify pgrst,'reload schema';
