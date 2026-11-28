-- Run after switching the app back or turning off SPORTMAP_V6_ENABLED.
-- Keep V5 profiles and all V6 preferences, drafts, feedback and audit rows.
update sportmap.v6_capability
set enabled=false, live_enabled=false, feedback_enabled=false
where singleton;
