import { authConfig } from "@/modules/auth/config";
import { createAuthClient } from "@/modules/auth/server";
import {
  oauthCallbackUrl,
  oauthStartInput,
  readEnabledOAuthProviders,
  validAuthorizeUrl,
} from "@/modules/auth/oauth";
import { readBoundedJson } from "@/modules/map/request-json";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  const config = authConfig();
  if (!config) return Response.json({ error: "unavailable" }, { status: 503, headers });
  if (request.headers.get("origin") !== config.origin) {
    return Response.json({ error: "forbidden" }, { status: 403, headers });
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return Response.json({ error: "unsupported_media_type" }, { status: 415, headers });
  }

  const parsed = oauthStartInput.safeParse(await readBoundedJson(request, 20_000));
  if (!parsed.success) {
    return Response.json({ error: "invalid_request" }, { status: 400, headers });
  }

  const { provider, next } = parsed.data;
  const enabled = await readEnabledOAuthProviders(config.url, config.key);
  if (enabled && !enabled[provider]) {
    return Response.json({ error: "provider_not_configured" }, { status: 503, headers });
  }

  const client = await createAuthClient({ writeCookies: true });
  if (!client) return Response.json({ error: "unavailable" }, { status: 503, headers });

  const redirectTo = oauthCallbackUrl(config.origin, next ?? "/");
  const { data, error } = await client.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      ...(provider === "google" ? { queryParams: { prompt: "select_account" } } : {}),
    },
  });

  if (error?.status === 429) {
    return Response.json({ error: "limited" }, { status: 429, headers });
  }
  const authorizeUrl = validAuthorizeUrl(data?.url, config.url);
  if (error || !authorizeUrl) {
    return Response.json({ error: "unavailable" }, { status: 503, headers });
  }
  return Response.json({ url: authorizeUrl }, { status: 200, headers });
}
