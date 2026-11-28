import { NextResponse, type NextRequest } from "next/server";
import { authConfig } from "@/modules/auth/config";
import { signInDestination } from "@/modules/auth/destination";
import { clearBrowserSession, createAuthClient, rotateSessionBoundary } from "@/modules/auth/server";
import { destinationAfterLogin } from "@/modules/onboarding/server";

function redirectNoStore(url: URL, status: 303 | 307 = 303) {
  const response = NextResponse.redirect(url, { status });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function loginFailureUrl(origin: string, code: "cancelled" | "failed" | "unavailable", next: string) {
  const target = new URL("/login", origin);
  target.searchParams.set("oauth", code);
  if (next && next !== "/") target.searchParams.set("next", next);
  return target;
}

export async function GET(request: NextRequest) {
  const config = authConfig();
  if (!config) {
    return redirectNoStore(new URL("/login", request.nextUrl.origin));
  }

  const params = request.nextUrl.searchParams;
  const safeNext = signInDestination(params.get("next") ?? "/");
  const oauthError = params.get("error");
  if (oauthError) {
    const kind = oauthError === "access_denied" ? "cancelled" : "failed";
    return redirectNoStore(loginFailureUrl(config.origin, kind, safeNext));
  }

  const code = params.get("code")?.trim();
  if (!code || code.length > 512) {
    return redirectNoStore(loginFailureUrl(config.origin, "failed", safeNext));
  }

  const client = await createAuthClient({ writeCookies: true });
  if (!client) {
    return redirectNoStore(loginFailureUrl(config.origin, "unavailable", safeNext));
  }

  const { data, error } = await client.auth.exchangeCodeForSession(code);
  if (error || !data.session) {
    await clearBrowserSession();
    return redirectNoStore(loginFailureUrl(config.origin, "failed", safeNext));
  }

  const access = await client.rpc("sportmap_account_access");
  if (access.error) {
    await client.auth.signOut({ scope: "local" }).catch(() => {});
    await clearBrowserSession();
    return redirectNoStore(loginFailureUrl(config.origin, "unavailable", safeNext));
  }

  await rotateSessionBoundary();
  if (access.data !== true) {
    return redirectNoStore(new URL("/account/restricted", config.origin));
  }

  const target = await destinationAfterLogin(client, safeNext);
  return redirectNoStore(new URL(target, config.origin));
}
