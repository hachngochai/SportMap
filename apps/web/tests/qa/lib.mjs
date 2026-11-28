import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import postgres from "postgres";
import { QaBlockedError } from "./blocked.mjs";

export const repo = fileURLToPath(new URL("../../../../", import.meta.url));
export const qaRoot = path.join(repo, ".local", "qa");
export const configPath = process.env.SPORTMAP_QA_CONFIG || path.join(qaRoot, "local.private.json");
export const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
export async function readJson(file) { return JSON.parse(await fs.readFile(file, "utf8")); }
export async function privateJson(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  await fs.writeFile(file, JSON.stringify(value, null, 2) + "\n", { mode: 0o600 });
  await fs.chmod(file, 0o600);
}
export function validateConfig(config) {
  const app = new URL(config.origin);
  const auth = new URL(config.supabaseUrl);
  if ([app, auth].some(url => url.username || url.password || url.pathname !== "/" || url.search || url.hash)) throw new Error("QA targets must be plain origins without credentials or paths.");
  if (config.owner !== "sportmap-qa-v1") throw new Error("QA ownership marker missing.");
  if (config.target === "hosted") {
    if (app.origin !== "https://sportmap-staging.dangthanhdat2372006.workers.dev"
      || auth.origin !== "https://mcrdupewchjcerfsjegz.supabase.co"
      || config.projectRef !== "mcrdupewchjcerfsjegz") throw new Error("Hosted staging target mismatch.");
  } else {
    if (config.target !== "local" || app.origin !== "http://127.0.0.1:3310"
      || auth.origin !== "http://127.0.0.1:55321"
      || new URL(config.adminDatabaseUrl).port !== "55322"
      || new URL(config.adminDatabaseUrl).hostname !== "127.0.0.1"
      || new URL(config.adminDatabaseUrl).username !== "postgres"
      || new URL(config.adminDatabaseUrl).pathname !== "/postgres"
      || config.projectRef !== "sportmap-qa") throw new Error("Local stack target mismatch.");
  }
  return config;
}
export async function load() {
  const config = validateConfig(await readJson(configPath));
  const manifestPath = path.join(qaRoot, config.target, "manifest.json");
  const manifest = await readJson(manifestPath);
  if (manifest.owner !== config.owner || manifest.target !== config.target
    || !/^qa-[a-z]{8,24}$/.test(manifest.runId)) throw new Error("Run manifest mismatch.");
  return { config, manifest, manifestPath };
}
export async function saveManifest(state) { await privateJson(state.manifestPath, state.manifest); }
export function sdk(config, key = config.publishableKey) {
  return createClient(config.supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
function literal(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Invalid SQL number.");
    return String(value);
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  if (Array.isArray(value)) return "ARRAY[" + value.map(literal).join(",") + "]";
  return "'" + String(value).replaceAll("'", "''") + "'";
}
export function database(config) {
  if (config.target === "local") {
    const sql = postgres(config.adminDatabaseUrl, { max: 5, connect_timeout: 10, onnotice() {} });
    return { query: (statement, values = []) => sql.unsafe(statement, values), close: () => sql.end() };
  }
  return {
    async query(statement, values = [], { readOnly = false } = {}) {
      const resolved = statement.replace(/\$(\d+)/g, (_, n) => literal(values[Number(n) - 1]));
      const queryPath = path.join(qaRoot, "hosted-query.sql");
      await fs.writeFile(queryPath, resolved, { mode: 0o600 });
      const args = ["db", "query", "--remote=" + config.projectRef, "--output-format=json", "--file", queryPath];
      args.push(readOnly ? "--read-only" : "--yes");
      const result = spawnSync(config.supabaseCli, args, { cwd: repo, encoding: "utf8", timeout: 60000 });
      await fs.rm(queryPath);
      if (result.status !== 0) throw new Error("Hosted fixture SQL failed. Raw output suppressed.");
      const parsed = JSON.parse(result.stdout);
      return parsed.rows ?? parsed.result?.rows ?? parsed.data ?? parsed;
    },
    async close() {},
  };
}
export async function actorSession(state, index, { fresh = false, existingOnly = false, saveSession = true } = {}) {
  const actor = state.manifest.actors[index];
  if (!actor?.uuid || state.manifest.deletedActors.includes(actor.logicalId)) throw new Error("Actor unavailable.");
  const sessionPath = path.join(qaRoot, state.config.target, "sessions", actor.logicalId + ".json");
  const client = sdk(state.config);
  let session = fresh ? null : await readJson(sessionPath).catch(() => null);
  if (!session && existingOnly) return null;
  if (!session && state.bootstrapBlocked) throw new QaBlockedError("Bootstrap stopped after Auth 429; prepare sessions at the configured pace before retrying.");
  if (!session) {
    const admin = sdk(state.config, state.config.adminKey);
    const generated = await admin.auth.admin.generateLink({ type: "magiclink", email: actor.email });
    if (generated.error) throw new Error("Session bootstrap generation failed: " + generated.error.code);
    const verified = await client.auth.verifyOtp({ type: "magiclink", token_hash: generated.data.properties.hashed_token });
    if (verified.error?.status === 429) {
      state.bootstrapBlocked = true;
      throw new QaBlockedError("Auth verification reached its existing rate limit (HTTP 429). Stop bootstrap and wait for the configured window.");
    }
    if (verified.error || verified.data.user?.id !== actor.uuid) throw new Error("Session bootstrap failed: " + (verified.error?.code ?? "identity_mismatch") + " HTTP " + (verified.error?.status ?? 0));
    session = verified.data.session;
  } else {
    const restored = await client.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
    if (restored.error || restored.data.user?.id !== actor.uuid) throw new Error("Saved session identity mismatch.");
    session = restored.data.session;
  }
  if (saveSession) await privateJson(sessionPath, session);
  return { actor, client, session, sessionPath };
}
export async function rpc(actor, name, args = {}) {
  const result = await actor.client.rpc(name, args);
  if (result.error) throw new Error("RPC " + name + " failed: " + result.error.code);
  return result.data;
}
export async function browserState(state, actor) {
  const cookies = [];
  const client = createServerClient(state.config.supabaseUrl, state.config.publishableKey, {
    cookieOptions: { name: "sportmap-auth", httpOnly: true, secure: state.config.target === "hosted", sameSite: "lax", path: "/" },
    cookies: { getAll: () => cookies, setAll: updates => {
      for (const update of updates) {
        const old = cookies.findIndex(c => c.name === update.name);
        if (old >= 0) cookies.splice(old, 1);
        cookies.push(update);
      }
    } },
  });
  const result = await client.auth.setSession({ access_token: actor.session.access_token, refresh_token: actor.session.refresh_token });
  if (result.error || result.data.user?.id !== actor.actor.uuid) throw new Error("Browser cookie identity mismatch.");
  const domain = new URL(state.config.origin).hostname;
  const ownedCookies = cookies.filter(c => c.value).map(c => ({
    name: c.name, value: c.value, domain, path: "/",
    httpOnly: true, secure: state.config.target === "hosted", sameSite: "Lax", expires: -1,
  }));
  if (state.config.target === "hosted") {
    const access = await readJson(path.join(qaRoot, "hosted", "access.json"));
    const accessCookies = access.cookies.filter(c => c.domain.replace(/^\./, "") === domain
      && (c.name.startsWith("CF_") || c.name.startsWith("__cf")));
    if (!accessCookies.length) throw new Error("Runner needs a valid staging Access session.");
    ownedCookies.push(...accessCookies);
  }
  return { cookies: ownedCookies, origins: [] };
}
export function safeFailure(error) {
  return { name: error.name, message: String(error.message).replace(/eyJ[A-Za-z0-9_.-]+/g, "[token]").replace(/sb_(secret|publishable)_[A-Za-z0-9_-]+/g, "[key]").slice(0, 600) };
}
