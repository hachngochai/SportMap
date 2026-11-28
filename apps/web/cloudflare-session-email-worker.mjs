import postgres from "postgres";
import { loadSessionEmailConfig, runSessionEmailBatch } from "./scripts/session-email.mjs";

export default {
  async scheduled(controller, env) {
    if (controller.cron !== "* * * * *" || env.SPORTMAP_SESSION_EMAIL_ENABLED !== "true") return;

    let config;
    try {
      config = loadSessionEmailConfig(env);
    } catch {
      throw new Error("Invalid session email configuration");
    }
    const connection = env.SPORTMAP_JOB_DB?.connectionString;
    if (!connection || config.relay.protocol !== "https:" || config.origin.protocol !== "https:") {
      throw new Error("Session email requires its dedicated job database and HTTPS configuration");
    }

    const database = postgres(connection, { max: 1, prepare: false, connect_timeout: 5, onnotice() {} });
    try {
      const counts = await runSessionEmailBatch(database, config);
      if (Object.values(counts).some(Boolean)) console.log(JSON.stringify({ kind: "session_email", ...counts }));
    } catch (error) {
      console.error(JSON.stringify({ kind: "session_email_job_failed", code: error.code ?? "unknown" }));
      throw new Error("Session email batch failed");
    } finally {
      await database.end({ timeout: 2 });
    }
  },
};
