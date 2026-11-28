-- Read-only post-migration checks for staging direct contact.
select
  exists(select from supabase_migrations.schema_migrations where version='20261112000100') as migration_recorded,
  (select count(*)=2 and bool_and(relrowsecurity) from pg_class
    where oid in('sportmap.player_invites'::regclass,'sportmap.player_messages'::regclass)) as rls_preserved,
  (select count(*)=3 from pg_constraint where contype='f'
    and conrelid in('sportmap.player_invites'::regclass,'sportmap.player_messages'::regclass)
    and confrelid='auth.users'::regclass) as auth_owned_contact,
  exists(select from pg_attribute where attrelid='sportmap.player_invites'::regclass
    and attname='allows_opening' and not attisdropped and attnotnull) as opener_flag,
  exists(select from pg_index where indexrelid='sportmap.player_invites_pair_idx'::regclass and indisunique) as unique_pair_preserved,
  (select bool_and(has_function_privilege('authenticated',sig,'EXECUTE') and not has_function_privilege('anon',sig,'EXECUTE'))
    from(values('public.sportmap_start_direct_chat(text,uuid,text,text,uuid)'),
      ('public.sportmap_report_direct_message(bigint,text)'),('public.sportmap_my_player_invites_v2()')) f(sig)) as rpc_grants,
  not has_function_privilege('authenticated','sportmap.can_read_direct_chat(uuid,uuid)','EXECUTE') as private_authorization,
  not has_table_privilege('sportmap_web_read','sportmap.player_invites','SELECT')
    and not has_table_privilege('sportmap_web_read','sportmap.player_messages','SELECT') as public_reader_denied,
  exists(select from sportmap.countries where code='VN' and game_chat_enabled and player_discovery_enabled) as existing_chat_flags_enabled;
