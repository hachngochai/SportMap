-- Roll back the application to staging 04fc7f0 first. Keep region data and new
-- province catalog entries; never remove saved cells, profiles or public venues.
-- v2/v4 find/save APIs retain their original behavior and grants throughout.
revoke execute on function public.sportmap_find_players_v5(text,text,jsonb,text,text,text,jsonb,boolean,boolean) from authenticated;
revoke execute on function public.sportmap_save_discovery_profile_v5(text,text,text,text,text[],text,text,text,jsonb,text,jsonb,jsonb,jsonb) from authenticated;
notify pgrst,'reload schema';
