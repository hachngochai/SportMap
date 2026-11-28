import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { repo, qaRoot } from "./lib.mjs";

const env = JSON.parse(await fs.readFile(path.join(qaRoot, "local.web.json"), "utf8"));
if (env.APP_ORIGIN !== "http://127.0.0.1:3310" || env.SUPABASE_URL !== "http://127.0.0.1:55321"
  || new URL(env.DATABASE_URL).hostname !== "127.0.0.1" || new URL(env.DATABASE_URL).pathname !== "/postgres"
  || new URL(env.DATABASE_URL).port !== "55322" || new URL(env.DATABASE_URL).username !== "qa_web_read") {
  throw new Error("QA web target mismatch.");
}
const child = spawn(process.execPath, [path.join(repo, "apps/web/node_modules/next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "3310"], {
  cwd: path.join(repo, "apps/web"),
  env: { PATH: process.env.PATH, NODE_ENV: "production", ...env },
  stdio: "inherit",
});
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => child.kill(signal));
child.once("exit", code => process.exit(code ?? 1));
