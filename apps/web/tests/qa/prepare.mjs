import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { parseEnv } from "node:util";
import { spawnSync } from "node:child_process";
import { makeManifest } from "./factory.mjs";
import { repo, qaRoot, privateJson, readJson, sdk, database, delay, validateConfig, saveManifest } from "./lib.mjs";

export function cli(config, args) {
  const result = spawnSync(config.supabaseCli, args, { cwd: repo, encoding: "utf8", timeout: 300000 });
  if (result.status !== 0) throw new Error("Supabase command failed: " + args[0] + " " + (args[1] || "") + ". Raw credential output suppressed.");
  return result.stdout;
}
export async function prepareLocal() {
  const runtime = path.join(qaRoot, "runtime");
  await fs.mkdir(path.join(runtime, "supabase"), { recursive: true, mode: 0o700 });
  const marker = path.join(runtime, "owner.json");
  const expected = { owner: "sportmap-qa-v1", projectRef: "sportmap-qa", apiPort: 55321, dbPort: 55322 };
  const previous = await readJson(marker).catch(() => null);
  if (previous && JSON.stringify(previous) !== JSON.stringify(expected)) throw new Error("Local stack owner mismatch.");
  await privateJson(marker, expected);
  await fs.cp(path.join(repo, "supabase", "migrations"), path.join(runtime, "supabase", "migrations"), { recursive: true });
  await fs.cp(path.join(repo, "supabase", "templates"), path.join(runtime, "supabase", "templates"), { recursive: true });
  const configText = [
    'project_id = "sportmap-qa"', '[api]', 'port = 55321',
    'schemas = ["public", "graphql_public"]', 'extra_search_path = ["public", "extensions"]',
    '[db]', 'port = 55322', 'shadow_port = 55320', 'major_version = 17',
    '[db.seed]', 'enabled = false', '[db.pooler]', 'enabled = false', 'port = 55329',
    '[studio]', 'enabled = false', 'port = 55323',
    '[local_smtp]', 'enabled = true', 'port = 55324',
    '[analytics]', 'enabled = false', 'port = 55327',
    '[auth]', 'site_url = "http://127.0.0.1:3310"', 'jwt_expiry = 900', 'enable_signup = false',
    '[auth.email]', 'enable_confirmations = true', 'max_frequency = "60s"', 'otp_length = 6', 'otp_expiry = 600',
    '[auth.email.template.confirmation]', 'subject = "Mã xác nhận SportMap"', 'content_path = "./supabase/templates/otp.html"',
    '[auth.email.template.magic_link]', 'subject = "Mã đăng nhập SportMap"', 'content_path = "./supabase/templates/otp.html"', '',
  ].join("\n");
  await fs.writeFile(path.join(runtime, "supabase", "config.toml"), configText);
  const supabaseCli = process.env.SUPABASE_CLI || "/mnt/d/sport_map_vibe/.local/supabase/supabase";
  const network = "sportmap_qa_loopback";
  const inspect = spawnSync("docker", ["network", "inspect", network], { encoding: "utf8" });
  if (inspect.status !== 0) {
    const created = spawnSync("docker", ["network", "create", "-o", "com.docker.network.bridge.host_binding_ipv4=127.0.0.1", network], { encoding: "utf8" });
    if (created.status !== 0) throw new Error("Could not create isolated loopback network.");
  }
  const config = { ...expected, target: "local", origin: "http://127.0.0.1:3310", supabaseUrl: "http://127.0.0.1:55321", supabaseCli };
  console.log("Starting runner-owned Supabase stack on ports 55321/55322/55324.");
  const running = spawnSync(supabaseCli, ["status", "--workdir", runtime, "-o", "env"], { cwd: repo, encoding: "utf8" });
  if (running.status !== 0) cli(config, ["start", "--workdir", runtime, "--network-id", network, "-x", "realtime,storage-api,imgproxy,studio,edge-runtime,logflare,vector,supavisor"]);
  cli(config, ["db", "push", "--workdir", runtime, "--yes"]);
  const values = parseEnv(cli(config, ["status", "--workdir", runtime, "-o", "env"]));
  Object.assign(config, { adminDatabaseUrl: values.DB_URL, publishableKey: values.PUBLISHABLE_KEY, adminKey: values.SECRET_KEY, mailpit: "http://127.0.0.1:55324" });
  validateConfig(config);
  if (!config.publishableKey?.startsWith("sb_publishable_") || !config.adminKey?.startsWith("sb_secret_")) throw new Error("Local Auth keys missing.");
  const db = database(config);
  try {
    const rows = await db.query("select count(*)::int as count from sportmap.venues");
    if (rows[0].count === 0) await db.query(await fs.readFile(path.join(repo, "supabase", "seed.sql"), "utf8"));
    const readerPassword = randomBytes(24).toString("hex");
    const jobPassword = randomBytes(24).toString("hex");
    await db.query(`do $$ begin
      if not exists (select from pg_roles where rolname='qa_web_read') then create role qa_web_read login; end if;
      if not exists (select from pg_roles where rolname='qa_job_runner') then create role qa_job_runner login; end if;
    end $$;`);
    await db.query("alter role qa_web_read password '" + readerPassword + "'; grant sportmap_discovery_reader to qa_web_read; alter role qa_web_read set default_transaction_read_only=on; alter role qa_web_read set statement_timeout='5s';");
    await db.query("alter role qa_job_runner password '" + jobPassword + "'; grant sportmap_jobs to qa_job_runner; alter role qa_job_runner set statement_timeout='10s';");
    const reader = new URL(config.adminDatabaseUrl);
    reader.username = "qa_web_read"; reader.password = readerPassword;
    const jobs = new URL(config.adminDatabaseUrl);
    jobs.username = "qa_job_runner"; jobs.password = jobPassword;
    config.webEnv = {
      DISCOVERY_SOURCE: "database", DISCOVERY_COUNTRY_CODE: "VN", SPORTMAP_AUTH_ENABLED: "true",
      SPORTMAP_PILOT: "true", APP_ORIGIN: config.origin, SUPABASE_URL: config.supabaseUrl,
      SUPABASE_PUBLISHABLE_KEY: config.publishableKey, DATABASE_URL: reader.toString(),
    };
    config.jobsDatabaseUrl = jobs.toString();
  } finally { await db.close(); }
  await privateJson(path.join(qaRoot, "local.private.json"), config);
  await privateJson(path.join(qaRoot, "local.web.json"), config.webEnv);
  return config;
}

export async function provision(config, { manifestPath = path.join(qaRoot, config.target, "manifest.json"), newManifest } = {}) {
  validateConfig(config);
  let manifest = await readJson(manifestPath).catch(() => null);
  if (manifest?.cleanup?.status === "complete") {
    await privateJson(path.join(qaRoot, "archive", manifest.runId, "manifest.json"), manifest);
    manifest = null;
  }
  if (!manifest) {
    manifest = newManifest ? newManifest() : makeManifest(config.target, process.env.QA_SOURCE_SHA || config.sourceSha || "unrecorded");
    await privateJson(manifestPath, manifest);
  }
  const state = { config, manifest, manifestPath };
  if (manifest.owner !== config.owner || manifest.target !== config.target) throw new Error("Provisioning owner mismatch.");
  const admin = sdk(config, config.adminKey);
  const health = await fetch(new URL("/auth/v1/health", config.supabaseUrl), { headers: { apikey: config.publishableKey }, signal: AbortSignal.timeout(10000) });
  if (!health.ok) throw new Error("Auth health check failed.");
  console.log("Provisioning " + manifest.runId + " in " + config.target + " through the Auth Admin API.");
  for (const actor of manifest.actors) {
    if (actor.uuid) {
      const existing = await admin.auth.admin.getUserById(actor.uuid);
      if (existing.error || existing.data.user?.app_metadata?.qa_run !== manifest.runId) throw new Error("Existing actor ownership mismatch.");
      continue;
    }
    const created = await admin.auth.admin.createUser({
      email: actor.email, email_confirm: true,
      app_metadata: { qa_owner: manifest.owner, qa_run: manifest.runId, qa_actor: actor.logicalId },
      user_metadata: { name: actor.nickname },
    });
    if (created.error) throw new Error("Synthetic account creation failed: " + created.error.code);
    actor.uuid = created.data.user.id;
    manifest.counts.seededActors++;
    await saveManifest(state);
    await delay(config.target === "hosted" ? 300 : 25);
  }
  return state;
}
