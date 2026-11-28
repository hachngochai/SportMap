-- Revert the Worker to a build without these calls before dropping the functions.
drop function public.sportmap_player_profile_page(uuid, text, boolean);
drop function public.sportmap_my_web_shell(boolean, boolean);
notify pgrst, 'reload schema';
