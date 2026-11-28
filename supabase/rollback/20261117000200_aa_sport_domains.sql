-- Disable the application AA flag first. Preserve all versioned domain data and legacy levels.
begin;
update sportmap.aa_capability set ready=false,profile_policy=false where singleton;
-- New mutation RPCs fail closed while the policy is inactive. Existing RPCs remain available.
commit;
