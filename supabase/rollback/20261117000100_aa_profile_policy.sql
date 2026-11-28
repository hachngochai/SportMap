-- First disable SPORTMAP_AA_ENABLED in the app, then execute inside a transaction.
begin;
update sportmap.aa_capability set ready=false,profile_policy=false where singleton;
do $$ declare f record; begin
 for f in select definition from sportmap.aa_function_backups loop execute f.definition; end loop;
end $$;
-- Additive tables/columns and user-entered data are intentionally retained.
commit;
