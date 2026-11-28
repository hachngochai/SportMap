#!/usr/bin/env bash
set -euo pipefail
umask 077

repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../../../.." && pwd -P)
supabase=${SUPABASE_CLI:-supabase}
export SUPABASE_EXPERIMENTAL_STACK=0 SUPABASE_TELEMETRY_DISABLED=1

case "${1:-}" in
  start)
    project="sportmap-v6-$(date +%s)${RANDOM}"
    work=$(mktemp -d "${TMPDIR:-/tmp}/sportmap-v6-stack.XXXXXXXX")
    read -r api pg shadow mail smtp <<< "$(node --input-type=module <<'JS'
import {createServer} from 'node:net';
import {once} from 'node:events';
const servers=Array.from({length:5},()=>createServer().listen(0,'127.0.0.1'));
await Promise.all(servers.map(server=>once(server,'listening')));
console.log(servers.map(server=>server.address().port).join(' '));
for (const server of servers) server.close();
JS
)"
    mkdir "$work/supabase"
    sed "s/^project_id = .*/project_id = \"$project\"/" "$repo/supabase/config.toml" > "$work/supabase/config.toml"
    cat >> "$work/supabase/config.toml" <<EOF

[api]
port = $api

[db]
port = $pg
shadow_port = $shadow

[local_smtp]
port = $mail
smtp_port = $smtp

[storage]
enabled = true

[db.seed]
enabled = true
EOF
    cp -a "$repo/supabase/templates" "$repo/supabase/functions" "$repo/supabase/migrations" "$work/supabase/"
    cp "$repo/supabase/seed.sql" "$work/supabase/seed.sql"
    printf '%s\n' "$project" > "$work/project"
    docker network create --label sportmap.qa=v6 -o com.docker.network.bridge.host_binding_ipv4=127.0.0.1 "$project" >/dev/null
    if ! "$supabase" --workdir "$work" start --network-id "$project" \
      -x realtime,imgproxy,studio,edge-runtime,logflare,vector,supavisor,postgres-meta > "$work/start.log" 2>&1; then
      printf 'Local stack setup failed. Check %s/start.log and stop %s.\n' "$work" "$work" >&2
      exit 1
    fi
    "$supabase" --workdir "$work" status -o json > "$work/status.json" 2> "$work/status.err"
    printf '%s/status.json\n' "$work"
    ;;
  stop)
    work=$(realpath -- "${2:?Provide the stack directory returned by start}")
    [[ "$(basename -- "$work")" == sportmap-v6-stack.* ]] || exit 2
    project=$(cat "$work/project")
    [[ "$project" =~ ^sportmap-v6-[0-9]+$ ]] || exit 2
    [[ "$(docker network inspect --format '{{index .Labels "sportmap.qa"}}' "$project")" == v6 ]] || exit 2
    "$supabase" --workdir "$work" stop --no-backup > "$work/stop.log" 2>&1
    if docker network inspect "$project" >/dev/null 2>&1; then docker network rm "$project" >/dev/null; fi
    ;;
  *)
    printf 'Usage: %s start | stop STACK_DIRECTORY\n' "$0" >&2
    exit 2
    ;;
esac
