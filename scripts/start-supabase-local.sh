#!/usr/bin/env bash
set -e
cd "$1"
systemctl start docker
docker network inspect sportmap_local >/dev/null 2>&1 || docker network create -o com.docker.network.bridge.host_binding_ipv4=127.0.0.1 sportmap_local >/dev/null
binding=$(docker network inspect sportmap_local --format "{{index .Options \"com.docker.network.bridge.host_binding_ipv4\"}}")
test "$binding" = "127.0.0.1"
export SUPABASE_EXPERIMENTAL_STACK=0 SUPABASE_TELEMETRY_DISABLED=1 SUPABASE_AUTH_SITE_URL=http://127.0.0.1:3100
ready=0
for attempt in 1 2 3 4 5 6; do
  if ./.local/supabase/supabase start --network-id sportmap_local -x realtime,storage-api,imgproxy,studio,edge-runtime,logflare,vector,supavisor > .local/supabase-start.log 2>&1; then ready=1; break; fi
  sleep 5
done
test "$ready" = "1"
./.local/supabase/supabase status -o env > .local/supabase.env
