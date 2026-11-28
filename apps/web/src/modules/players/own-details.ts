import "server-only";
import { cache } from "react";
import { createAuthClient } from "@/modules/auth/server";

// React cache is scoped to the current server request, never shared across viewers.
export const ownPlayerDetails = cache(async () => {
  const client = await createAuthClient();
  if (!client) return null;
  if (process.env.SPORTMAP_AVATAR_ENABLED === "true") {
    const result = await client.rpc("sportmap_my_player_details_v5");
    if (result.error?.code !== "PGRST202") return result;
  }
  return client.rpc("sportmap_my_player_details");
});
