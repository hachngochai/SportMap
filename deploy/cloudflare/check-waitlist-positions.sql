select
  to_regprocedure('public.sportmap_my_waitlist_positions()') is not null as rpc_exists,
  (select provolatile='s' and prosecdef from pg_proc where oid='public.sportmap_my_waitlist_positions()'::regprocedure) as stable_definer,
  has_function_privilege('authenticated','public.sportmap_my_waitlist_positions()','execute') as member_can_read,
  not has_function_privilege('anon','public.sportmap_my_waitlist_positions()','execute') as guest_denied,
  not has_function_privilege('sportmap_discovery_reader','public.sportmap_my_waitlist_positions()','execute') as public_reader_denied;
