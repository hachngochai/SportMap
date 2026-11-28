import postgres from "postgres";
import { checkPilotFeatures, checkPilotJobGrants, PilotFeatureError, pilotFlags } from "./check-pilot-features.mjs";
import { loadSessionEmailConfig } from "./session-email.mjs";

const loopback = new Set(["localhost", "127.0.0.1", "[::1]"]);
const mode = process.argv[2];
const local = process.argv[3] === "--local";
const env = process.env;

class PilotConfigError extends Error {}

function check(condition, message) {
  if (!condition) throw new PilotConfigError(message);
}

function parsed(name) {
  try { return new URL(env[name]); } catch { throw new PilotConfigError(name + " must be configured as a URL."); }
}

function origin(name, allowLocalHttp = false) {
  const url = parsed(name);
  check(!url.username && !url.password && url.pathname === "/" && !url.search && !url.hash, name + " must be an origin.");
  check(url.protocol === "https:" || (allowLocalHttp && local && url.protocol === "http:" && loopback.has(url.hostname)),
    name + " must use HTTPS.");
  return url;
}

function connection(name) {
  const url = parsed(name);
  check(["postgres:", "postgresql:"].includes(url.protocol) && url.username && url.password && url.pathname.length > 1,
    name + " must point to a dedicated PostgreSQL login.");
  check(local ? loopback.has(url.hostname) : url.searchParams.getAll("sslmode").join(",") === "verify-full",
    local ? name + " must use loopback for the rehearsal." : name + " must specify sslmode=verify-full.");
  check(!url.searchParams.has("host") && !url.searchParams.has("ssl") && !url.hostname.includes(","),
    name + " contains unsupported connection overrides.");
  return postgres(url.toString(), { max: 1, prepare: false, connect_timeout: 5, onnotice() {} });
}

async function checkRole(sql, role) {
  const [row] = await sql`
    select not (r.rolsuper or r.rolbypassrls or r.rolcreaterole or r.rolcreatedb) as restricted,
      pg_has_role(current_user, ${role}, 'member') as member,
      pg_has_role(current_user, 'authenticated', 'member') as authenticated,
      pg_has_role(current_user, 'anon', 'member') as anon,
      pg_has_role(current_user, 'sportmap_jobs', 'member') as jobs,
      pg_has_role(current_user, 'sportmap_discovery_reader', 'member') as reader,
      (select setting::integer between 1 and 15000 from pg_catalog.pg_settings where name='statement_timeout') as bounded,
      has_table_privilege(current_user, (select c.oid from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname='sportmap' and c.relname='player_profiles'), 'select, insert, update, delete') as player_access,
      has_table_privilege(current_user, (select c.oid from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname='sportmap' and c.relname='ready_radar'), 'select, insert, update, delete') as radar_access,
      has_table_privilege(current_user, (select c.oid from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname='sportmap' and c.relname='game_messages'), 'select, insert, update, delete') as chat_access,
      has_table_privilege(current_user, (select c.oid from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname='sportmap' and c.relname='games'), 'insert, update, delete') as game_write
    from pg_catalog.pg_roles r where r.rolname=current_user
  `;
  check(row?.restricted && row.member && row.bounded && !row.authenticated && !row.anon
    && row.player_access === false && row.radar_access === false && row.chat_access === false && row.game_write === false
    && (role === "sportmap_jobs" ? !row.reader : !row.jobs),
  "Database login has incorrect roles, private table access, or statement timeout.");
}

async function web() {
  const enabled = pilotFlags(env);
  check(env.SPORTMAP_PILOT === "true" && env.DISCOVERY_SOURCE === "database" && env.SPORTMAP_AUTH_ENABLED === "true",
    "Enable SPORTMAP_PILOT, database discovery and Auth for the hosted pilot.");
  check(!env.SUPABASE_SECRET_KEY && !env.SUPABASE_SERVICE_ROLE_KEY && !env.SUPABASE_SERVICE_KEY
    && (local || !env.SPORTMAP_JOB_DATABASE_URL), "Separate the web environment from operator and worker credentials.");
  check(env.NODE_TLS_REJECT_UNAUTHORIZED !== "0", "Enable TLS certificate verification.");
  const site = origin("APP_ORIGIN");
  const auth = origin("SUPABASE_URL", true);
  if (local) check(loopback.has(site.hostname) && loopback.has(auth.hostname), "The local rehearsal only accepts loopback origins.");
  const map = new URL(env.NEXT_PUBLIC_MAP_TILE_URL || env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/liberty");
  check(map.protocol === "https:" && !map.username && !map.password, "Use an HTTPS map source without embedded credentials.");
  check(/^sb_publishable_[a-zA-Z0-9_-]+$/.test(env.SUPABASE_PUBLISHABLE_KEY ?? ""), "Set a Supabase publishable key.");
  const country = env.DISCOVERY_COUNTRY_CODE || "VN";
  check(/^[A-Z]{2}$/.test(country), "Set a valid discovery country code.");
  const sql = connection("DATABASE_URL");
  try {
    await checkRole(sql, "sportmap_discovery_reader");
    const [catalog] = await sql`
      select current_setting('default_transaction_read_only')='on' as readonly,
        co.game_creation_enabled and co.core_features_enabled and co.player_discovery_enabled as enabled,
        exists(select from sportmap.venue_public_sources src join sportmap.venues v on v.id=src.venue_id
          join sportmap.cities c on c.id=v.city_id
          join sportmap.venue_sports vs on vs.venue_id=v.id
          where c.country_code=co.code and v.is_public) as reviewed
      from sportmap.countries co where co.code=${country}
    `;
    check(catalog?.readonly && catalog.enabled && catalog.reviewed,
      "The reader must be read-only and the pilot country must have enabled core flows and a reviewed venue.");
    await checkPilotFeatures(sql, auth, env.SUPABASE_PUBLISHABLE_KEY, enabled);
  } finally { await sql.end(); }
  const health = await fetch(new URL("/auth/v1/health", auth), {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY },
    redirect: "error", signal: AbortSignal.timeout(5000),
  });
  check(health.ok, "Supabase Auth health check failed.");
}

async function jobs() {
  check(env.NODE_TLS_REJECT_UNAUTHORIZED !== "0", "Enable TLS certificate verification.");
  check(env.SPORTMAP_SESSION_EMAIL_ENABLED === undefined || ["true", "false"].includes(env.SPORTMAP_SESSION_EMAIL_ENABLED),
    "SPORTMAP_SESSION_EMAIL_ENABLED must be true or false.");
  let email;
  try { email = loadSessionEmailConfig(env); } catch { throw new PilotConfigError("Configure an outbox relay, sender and token before enabling email."); }
  if (email && !local) check(email.origin.protocol === "https:" && email.relay.protocol === "https:", "Hosted session emails require HTTPS.");
  const sql = connection("SPORTMAP_JOB_DATABASE_URL");
  try {
    await checkRole(sql, "sportmap_jobs");
    await checkPilotJobGrants(sql, email !== null);
  } finally { await sql.end(); }
}

try {
  check(["web","jobs"].includes(mode) && (process.argv.length === 3 || (local && process.argv.length === 4)),
    "Usage: node scripts/check-pilot.mjs web|jobs [--local]");
  if (mode === "web") await web();
  else await jobs();
  console.log(JSON.stringify({ pilot: mode, scope: local ? "local" : "host", status: "ready" }));
} catch (error) {
  // SQL/transport failures may contain connection metadata. Output only authored validation errors.
  console.error(error instanceof PilotConfigError || error instanceof PilotFeatureError
    ? "Pilot check failed: " + error.message : "Pilot check failed: configuration or dependency unavailable.");
  process.exitCode = 1;
}
