-- Deploy 5ca8b06 before this rollback. Only the additive records RPC is removed.
begin;
drop function if exists public.sportmap_admin_records_v2(text,text,integer,text,text);
delete from supabase_migrations.schema_migrations where version='20261115000400';
notify pgrst,'reload schema';
commit;
