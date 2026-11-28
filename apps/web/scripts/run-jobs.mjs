import { readFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { setTimeout } from "node:timers/promises";
import postgres from "postgres";
import { loadSessionEmailConfig, runSessionEmailBatch } from "./session-email.mjs";

const local = await readFile(new URL("../.env.local",import.meta.url),"utf8").then(parseEnv).catch(() => ({}));
const env = { ...local, ...process.env };
const connection = env.SPORTMAP_JOB_DATABASE_URL;
if (!connection) throw new Error("SPORTMAP_JOB_DATABASE_URL is required.");
const database = postgres(connection,{max:1,connect_timeout:5,onnotice(){}});
let email = null;
try {
  email = loadSessionEmailConfig(env);
} catch {
  console.error(JSON.stringify({ kind: "session_email_configuration_invalid" }));
}
let stopping = false;
process.on("SIGTERM",() => { stopping = true; });
process.on("SIGINT",() => { stopping = true; });
try {
  while (!stopping) {
    try {
      const [row] = await database`select public.sportmap_process_due_jobs() as sent`;
      if (row.sent > 0) console.log(JSON.stringify({kind:"reminders",count:row.sent}));
    } catch (error) {
      console.error(JSON.stringify({kind:"jobs_failed",code:typeof error.code === "string" ? error.code : "unknown"}));
    }
    if (email && !stopping) {
      try {
        const counts = await runSessionEmailBatch(database, email);
        if (Object.values(counts).some(Boolean)) console.log(JSON.stringify({ kind: "session_email", ...counts }));
      } catch (error) {
        console.error(JSON.stringify({ kind: "session_email_job_failed", code: typeof error.code === "string" ? error.code : "unknown" }));
      }
    }
    if (!stopping) await setTimeout(30_000);
  }
} finally {
  await database.end();
}
