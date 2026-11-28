-- Disable SPORTMAP_DISCOVERY_V2_ENABLED before returning the app to AA.
-- Keep additive functions, format invariant and existing user data.
begin;
update sportmap.aa_capability set search_ready=false where singleton;
commit;
