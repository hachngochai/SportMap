-- Stop the relay worker and disable the web email flag before applying this rollback.
-- Keep opt-ins, delivery outcomes and deduplication keys for recovery.
update sportmap.countries set session_email_enabled=false where session_email_enabled;
