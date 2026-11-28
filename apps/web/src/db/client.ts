import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/postgres-js";
import { after } from "next/server";
import postgres from "postgres";

type Database = ReturnType<typeof drizzle>;
type CloudflareEnv = { SPORTMAP_DB?: { connectionString: string } };
let database: Database | undefined;
const requestDatabases = new WeakMap<object, Database>();

export function getDatabase() {
  if (process.env.SPORTMAP_RUNTIME === "cloudflare") {
    const { env, ctx } = getCloudflareContext();
    const existing = requestDatabases.get(ctx);
    if (existing) return existing;
    const connection = (env as CloudflareEnv).SPORTMAP_DB?.connectionString;
    if (!connection) throw new Error("SportMap requires the SPORTMAP_DB Hyperdrive binding.");
    // Workers sockets belong to the current invocation. Hyperdrive owns the origin pool.
    const sql = postgres(connection, {
      max: 1, idle_timeout: 5, prepare: true, fetch_types: false, connect_timeout: 5,
    });
    const scoped = drizzle(sql);
    // Server Components may continue reading while the response is streaming.
    after(() => sql.end({ timeout: 2 }).catch(() => {}));
    requestDatabases.set(ctx, scoped);
    return scoped;
  }
  if (!database) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is required to use the SportMap database.");
    }

    database = drizzle(postgres(connectionString, { prepare: false }));
  }

  return database;
}
