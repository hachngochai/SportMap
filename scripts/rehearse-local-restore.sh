#!/usr/bin/env bash
set -euo pipefail

# Run inside the SportMap Supabase DB container. Read the source through its Unix socket.
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGSERVICE PGSERVICEFILE
umask 077
if [[ $# -gt 1 || (${1:-} != '' && ${1:-} != '--isolated') ]]; then
  echo 'Usage: rehearse-local-restore.sh [--isolated]' >&2
  exit 1
fi
isolated=${1:-}
if [[ $isolated && $(id -u) == 0 ]]; then
  echo 'Run the isolated rehearsal as the container postgres OS user.' >&2
  exit 1
fi

work=$(mktemp -d /tmp/sportmap-restore.XXXXXXXX)
[[ $work =~ ^/tmp/sportmap-restore\.[a-zA-Z0-9]+$ ]]
target="sportmap_restore_${work##*.}"
target=${target,,}
created=false
cluster_started=false
connection=()
cleanup() {
  local status=$?
  if [[ $cluster_started == true ]] &&
    ! pg_ctl -D "$work/data" -m fast -w stop > /dev/null 2>&1 &&
    ! pg_ctl -D "$work/data" -m immediate -w stop > /dev/null 2>&1; then
    echo 'Could not stop the isolated rehearsal cluster.' >&2
    status=1
  fi
  if [[ $created == true ]] && ! dropdb -U supabase_admin --maintenance-db=postgres "$target" > /dev/null 2>&1; then
    echo "Could not drop the rehearsal database $target." >&2
    status=1
  fi
  if ! rm -rf -- "$work"; then
    echo 'Could not remove the private rehearsal directory.' >&2
    status=1
  fi
  exit "$status"
}
trap cleanup EXIT

source_db=(psql -X -U supabase_admin -d postgres -v ON_ERROR_STOP=1)
if [[ $isolated ]]; then
  # Copy role names, privilege flags and memberships only. All copied roles are NOLOGIN.
  "${source_db[@]}" -At > "$work/roles.sql" <<'SQL'
select format('create role %I %s %s %s %s %s %s nologin;', rolname,
  case when rolsuper then 'superuser' else 'nosuperuser' end,
  case when rolbypassrls then 'bypassrls' else 'nobypassrls' end,
  case when rolinherit then 'inherit' else 'noinherit' end,
  case when rolcreaterole then 'createrole' else 'nocreaterole' end,
  case when rolcreatedb then 'createdb' else 'nocreatedb' end,
  case when rolreplication then 'replication' else 'noreplication' end)
from pg_roles where rolname !~ '^pg_' and rolname <> 'supabase_admin'
order by rolname;
select format('grant %I to %I with admin %s, inherit %s, set %s;',
  granted.rolname, member.rolname, m.admin_option::text, m.inherit_option::text, m.set_option::text)
from pg_auth_members m join pg_roles granted on granted.oid=m.roleid
  join pg_roles member on member.oid=m.member
order by granted.rolname, member.rolname, m.admin_option, m.inherit_option, m.set_option;
SQL
  initdb --username=supabase_admin --auth=trust --no-instructions -D "$work/data" > "$work/init.log" 2>&1
  mkdir "$work/socket"
  pg_ctl -D "$work/data" -l "$work/postgres.log" -o "-k $work/socket -c listen_addresses=''" -w start > /dev/null
  cluster_started=true
  connection=(-h "$work/socket")
  psql -X "${connection[@]}" -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -f "$work/roles.sql" > /dev/null
fi

pg_dump -U supabase_admin -d postgres --format=custom \
  --exclude-extension=pg_cron --exclude-schema=cron \
  --exclude-table-data=sportmap.ready_radar \
  --exclude-table-data=sportmap.player_discovery_grants \
  --exclude-table-data=sportmap.player_search_limits \
  --exclude-table-data=sportmap.v6_feedback_limits \
  --file="$work/backup.dump"
createdb "${connection[@]}" -U supabase_admin --maintenance-db=postgres --template=template0 "$target"
if [[ ! $isolated ]]; then created=true; fi
if ! pg_restore "${connection[@]}" -U supabase_admin --exit-on-error --single-transaction -d "$target" "$work/backup.dump" 2>"$work/restore.log"; then
  echo "Restore failed. Database details were withheld." >&2
  exit 1
fi

psql -X "${connection[@]}" -U supabase_admin -d "$target" -v ON_ERROR_STOP=1 -At <<'SQL'
do $$
begin
  if not exists(select from pg_extension where extname='postgis')
    or not exists(select from auth.users)
    or not exists(select from sportmap.games)
    or not exists(select from sportmap.venue_public_sources)
    or exists(select from sportmap.ready_radar)
    or exists(select from sportmap.player_discovery_grants)
    or exists(select from sportmap.player_search_limits)
    or exists(select from sportmap.v6_feedback_limits)
    or exists(select from pg_class where oid in (
      'sportmap.player_messages'::regclass, 'sportmap.session_capacity'::regclass,
      'sportmap.session_templates'::regclass, 'sportmap.v6_preferences'::regclass,
      'sportmap.v6_onboarding'::regclass, 'sportmap.v6_feedback'::regclass,
      'sportmap.v6_feedback_images'::regclass, 'sportmap.v6_feedback_audit'::regclass,
      'sportmap.v6_feedback_limits'::regclass
    ) and not relrowsecurity)
    or has_table_privilege('authenticated','sportmap.v6_feedback_images','select')
    or has_table_privilege('anon','sportmap.v6_feedback','select')
    or has_function_privilege('anon','public.sportmap_game_thread_page(text,bigint)','execute')
    or not has_function_privilege('authenticated','public.sportmap_game_thread_page(text,bigint)','execute')
  then raise exception 'Restore verification failed'; end if;
end $$;
select json_build_object(
  'restored',true,
  'auth_accounts',(select count(*) from auth.users),
  'games',(select count(*) from sportmap.games),
  'approved_venues',(select count(*) from sportmap.venue_public_sources),
  'venue_candidates',(select count(*) from sportmap.venue_import_candidates),
  'session_templates',(select count(*) from sportmap.session_templates),
  'v6_preferences',(select count(*) from sportmap.v6_preferences),
  'v6_onboarding',(select count(*) from sportmap.v6_onboarding),
  'v6_feedback',(select count(*) from sportmap.v6_feedback),
  'v6_feedback_images',(select count(*) from sportmap.v6_feedback_images),
  'v6_feedback_audit',(select count(*) from sportmap.v6_feedback_audit),
  'latest_migration',(select max(version) from supabase_migrations.schema_migrations)
);
SQL
