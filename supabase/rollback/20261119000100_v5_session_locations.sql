-- Roll the application back first. Keep locations, proposals, receipts and game history.
update sportmap.countries set session_locations_enabled = false where session_locations_enabled;
notify pgrst, 'reload schema';
