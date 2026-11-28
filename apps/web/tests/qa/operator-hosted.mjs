// Operator-only. Never imported by Next.js, browser bundles, or a web server.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { qaRoot, privateJson } from "./lib.mjs";
const cli = "/mnt/d/sport_map_vibe/.local/supabase/supabase";
const result = spawnSync(cli, ["projects", "api-keys", "--remote=mcrdupewchjcerfsjegz", "--reveal", "--output-format=json"], {encoding:"utf8"});
if (result.status !== 0) throw new Error("Operator key lookup failed; raw output suppressed.");
const body=JSON.parse(result.stdout);
const keys=Array.isArray(body)?body:body.api_keys ?? body.keys;
if (!Array.isArray(keys)) throw new Error("Unexpected key response shape.");
const values=keys.map(k=>k.api_key ?? k.value);
const adminKey=values.find(k=>k?.startsWith("sb_secret_"));
const publishableKey=values.find(k=>k?.startsWith("sb_publishable_"));
if (!adminKey || !publishableKey) throw new Error("Expected current publishable and secret keys.");
await privateJson(path.join(qaRoot,"hosted.private.json"), {
  owner:"sportmap-qa-v1",target:"hosted",
  origin:"https://sportmap-staging.dangthanhdat2372006.workers.dev",
  supabaseUrl:"https://mcrdupewchjcerfsjegz.supabase.co",projectRef:"mcrdupewchjcerfsjegz",
  supabaseCli:cli,adminKey,publishableKey,
  sourceSha:process.env.QA_DEPLOYED_SHA ?? null,
  workerVersion:process.env.QA_WORKER_VERSION ?? null,
  quota:null
});
console.log("Stored operator-only staging config with private file permissions; keys suppressed.");
