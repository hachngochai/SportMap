import { randomBytes } from "node:crypto";
import { appendFile, readFile, writeFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";

const envFile = new URL("../.env.local", import.meta.url);
const demoHost = "host@sportmap.test";
const demoPlayers = ["ban-choi-1@sportmap.test", "ban-choi-2@sportmap.test", "ban-choi-3@sportmap.test"];
const users = [demoHost, "player@sportmap.test", ...demoPlayers];
const role = "sportmap_web_read";
const origin = "http://127.0.0.1:3100";

function loopbackUrl(value, protocol) {
  const url = new URL(value);
  if (url.protocol !== protocol || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) {
    throw new Error("This script only configures loopback services.");
  }
  return url;
}

async function setup() {
  const cliEnvPath = process.argv[2];
  if (!cliEnvPath) throw new Error("Provide the ignored local status env file from supabase status -o env.");
  const values = parseEnv(await readFile(cliEnvPath, "utf8"));
  const apiUrl = loopbackUrl(values.API_URL, "http:");
  const dbUrl = loopbackUrl(values.DB_URL, "postgresql:");
  if (dbUrl.username !== "postgres" || dbUrl.pathname !== "/postgres" || dbUrl.port !== "54322") {
    throw new Error("Expected the SportMap Supabase local database on port 54322.");
  }
  const { PUBLISHABLE_KEY, SECRET_KEY } = values;
  if (!PUBLISHABLE_KEY?.startsWith("sb_publishable_") || !SECRET_KEY?.startsWith("sb_secret_")) {
    throw new Error("Local Supabase must provide publishable and secret keys.");
  }

  const existing = await readFile(envFile, "utf8").then(parseEnv).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  let password = randomBytes(24).toString("hex");
  if (existing) {
    if (existing.SPORTMAP_LOCAL_SETUP !== "true" || existing.SUPABASE_URL !== apiUrl.origin) {
      throw new Error("Existing .env.local has different settings. Keep a backup and move it before running setup.");
    }
    const saved = loopbackUrl(existing.DATABASE_URL, "postgresql:");
    if (saved.username !== role || !/^[0-9a-f]{48}$/.test(saved.password)) {
      throw new Error("Existing local database credentials do not match SportMap setup.");
    }
    password = saved.password;
    if (saved.host !== dbUrl.host || saved.pathname !== dbUrl.pathname) {
      throw new Error("Existing configuration points to a different local database.");
    }
  }

  let jobsPassword = randomBytes(24).toString("hex");
  if (existing?.SPORTMAP_JOB_DATABASE_URL) {
    const saved = loopbackUrl(existing.SPORTMAP_JOB_DATABASE_URL, "postgresql:");
    if (saved.username !== "sportmap_job_runner" || !/^[0-9a-f]{48}$/.test(saved.password) || saved.host !== dbUrl.host) {
      throw new Error("Existing job runner configuration does not match local setup.");
    }
    jobsPassword = saved.password;
  }

  const admin = createClient(apiUrl.origin, SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const sql = postgres(dbUrl.toString(), { max: 1, connect_timeout: 5, onnotice() {} });
  try {
    await sql.begin(async (tx) => {
      const [catalog] = await tx`select game_creation_enabled from sportmap.countries where code = 'VN'`;
      if (!catalog?.game_creation_enabled) throw new Error("Apply migrations and load the SportMap local seed before setup.");
      const [reader] = await tx`select rolname from pg_catalog.pg_roles where rolname = ${role}`;
      if (!reader) await tx`create role sportmap_web_read login`;
      await tx.unsafe(`alter role sportmap_web_read password '${password}'`);
      await tx`grant sportmap_discovery_reader to sportmap_web_read`;
      await tx`alter role sportmap_web_read set statement_timeout = '5s'`;
      await tx`alter role sportmap_web_read set default_transaction_read_only = on`;
      const [jobRole] = await tx`select rolname from pg_catalog.pg_roles where rolname = 'sportmap_job_runner'`;
      if (!jobRole) await tx`create role sportmap_job_runner login`;
      await tx.unsafe(`alter role sportmap_job_runner password '${jobsPassword}'`);
      await tx`grant sportmap_jobs to sportmap_job_runner`;
      await tx`alter role sportmap_job_runner set statement_timeout = '10s'`;
    });
    for (const email of users) {
      const { error } = await admin.auth.admin.createUser({ email, email_confirm: true });
      if (error && error.code !== "email_exists" && error.code !== "user_already_exists") {
        throw new Error("Unable to prepare the local test accounts. Auth status " + (error.status ?? "unknown") + ".");
      }
    }

    await sql.begin(async (tx) => {
      const demos = await tx`
        insert into sportmap.player_profiles (user_id, city_id, visible, play_time, play_style, is_demo)
        select id, 'ho-chi-minh-city', true, 'weekend', 'social', true
        from auth.users where email in ${tx(demoPlayers)}
        on conflict (user_id) do nothing returning user_id
      `;
      // Explicit local fixture area only; never backfill real profiles from city/home notes.
      await tx`update sportmap.player_profiles p set play_cell = 'v1:14335:4789'
        from auth.users u where u.id=p.user_id and u.email in ${tx(demoPlayers)}
          and p.is_demo and p.city_id='ho-chi-minh-city' and p.play_cell is null`;
      for (const { user_id } of demos) {
        await tx`insert into sportmap.player_sports (user_id, sport_id)
          values (${user_id}, 'football'), (${user_id}, 'badminton'), (${user_id}, 'billiards')`;
      }
    });

    await sql`
      insert into sportmap.moderators (user_id,country_code)
      select id,'VN' from auth.users where email = ${demoHost}
      on conflict do nothing
    `;

    // Assign just the known local fixture. Preserve a previously assigned host.
    await sql`
      update sportmap.games g
      set host_user_id = u.id, starts_at = greatest(g.starts_at, now() + interval '2 hours')
      from auth.users u
      where u.email = ${demoHost}
        and g.id = 'sample-football' and g.venue_id = 'sample-binh-thanh'
        and g.host_user_id is null and g.status = 'open'
    `;
  } finally {
    await sql.end();
  }
  if (!existing) {
    const readerUrl = new URL(dbUrl);
    readerUrl.username = role;
    readerUrl.password = password;
    await writeFile(envFile, [
      "SPORTMAP_LOCAL_SETUP=true",
      "DISCOVERY_SOURCE=database",
      "DISCOVERY_COUNTRY_CODE=VN",
      "SPORTMAP_AUTH_ENABLED=true",
      "APP_ORIGIN=" + origin,
      "SUPABASE_URL=" + apiUrl.origin,
      "SUPABASE_PUBLISHABLE_KEY=" + PUBLISHABLE_KEY,
      "DATABASE_URL=" + readerUrl.toString(),
      "",
    ].join("\n"), { flag: "wx", mode: 0o600 });
  }
  if (!existing?.SPORTMAP_JOB_DATABASE_URL) {
    const jobsUrl = new URL(dbUrl);
    jobsUrl.username = "sportmap_job_runner";
    jobsUrl.password = jobsPassword;
    await appendFile(envFile, "\nSPORTMAP_JOB_DATABASE_URL=" + jobsUrl.toString() + "\n");
  }
  console.log("SportMap local configured at " + origin + ". Demo accounts: " + users.join(", "));
}

try {
  await setup();
} catch (error) {
  // Driver errors can include credentials and query values.
  console.error(error.constructor === Error ? error.message : "SportMap local setup failed. Check local stack status and migrations.");
  process.exitCode = 1;
}
