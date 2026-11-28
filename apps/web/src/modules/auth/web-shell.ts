import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { hasAuthCookie } from "./config";
import { createAuthClient, getSessionAccess } from "./server";
import type { Preferences } from "@/modules/preferences/appearance";

type StoredPreferences = Omit<Preferences, "palette" | "theme"> & {
  palette: Preferences["palette"] | null;
  theme: Preferences["theme"] | null;
};

type WebShell = {
  displayName: string;
  hasAvatar: boolean;
  admin: boolean;
  moderator: boolean;
  preferences: StoredPreferences | null;
};

// The header and appearance share a single read for this authenticated request.
// The shell RPC is gated by the same account-access check, so it runs alongside
// the session read instead of waiting for it.
export const readWebShell = cache(async (): Promise<WebShell | null> => {
  if (!hasAuthCookie((await cookies()).getAll())) return null;
  const client = await createAuthClient();
  if (!client) return null;
  const [access, result] = await Promise.all([
    getSessionAccess(),
    client.rpc("sportmap_my_web_shell", {
      include_avatar: process.env.SPORTMAP_AVATAR_ENABLED === "true",
      include_preferences: process.env.SPORTMAP_V6_ENABLED === "true",
    }),
  ]);
  if (access.status !== "allowed") return null;
  return result.error ? null : result.data ?? null;
});
