-- Disable app AA flag first; preserve user-entered weekly schedules and sport data.
begin;
update sportmap.aa_capability set ready=false,profile_policy=false where singleton;
commit;
