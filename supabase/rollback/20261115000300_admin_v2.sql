-- Deploy the previous web version before running. No business data is deleted.
begin;
drop function if exists public.sportmap_admin_overview_v2(integer);
drop function if exists public.sportmap_admin_list_v2(text,text,integer,text);
delete from supabase_migrations.schema_migrations where version='20261115000300';
notify pgrst,'reload schema';
commit;
