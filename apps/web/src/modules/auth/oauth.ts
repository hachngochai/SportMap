import { z } from "zod";
import { signInDestination } from "./destination.ts";

export const oauthProviders = ["google", "facebook"] as const;
export type OAuthProvider = (typeof oauthProviders)[number];

export const oauthStartInput = z.strictObject({
  provider: z.enum(oauthProviders),
  next: z.string().max(18_000).optional(),
});

export function oauthCallbackUrl(origin: string, next: unknown): string {
  const safeNext = signInDestination(next);
  const url = new URL("/auth/callback", origin);
  url.searchParams.set("next", safeNext);
  return url.toString();
}

export function validAuthorizeUrl(candidate: string | null | undefined, supabaseOrigin: string): string | null {
  if (!candidate || typeof candidate !== "string") return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.origin !== supabaseOrigin) return null;
    if (!parsed.pathname.startsWith("/auth/v1/authorize")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function readEnabledOAuthProviders(
  supabaseUrl: string,
  publishableKey: string,
): Promise<Record<OAuthProvider, boolean> | null> {
  try {
    const response = await fetch(supabaseUrl + "/auth/v1/settings", {
      method: "GET",
      headers: { apikey: publishableKey },
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { external?: Record<string, unknown> } | null;
    const ext = data?.external;
    if (!ext || typeof ext !== "object") return null;
    return {
      google: ext.google === true,
      facebook: ext.facebook === true,
    };
  } catch {
    return null;
  }
}
