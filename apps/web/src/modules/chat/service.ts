import "server-only";
import { sql } from "drizzle-orm";
import { getDatabase } from "@/db/client";
import { discoveryCountryCode } from "@/modules/map/country-config";

export async function gameChatEnabled() {
  const [country] = await getDatabase().execute<{ enabled: boolean }>(sql`
    select game_chat_enabled as enabled from sportmap.countries where code = ${discoveryCountryCode()}
  `);
  return country?.enabled === true;
}
