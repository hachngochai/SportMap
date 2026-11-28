import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authConfig, hasAuthCookie } from "@/modules/auth/config";
import { readFreshAccessToken } from "@/modules/auth/cookie-session";
import { openFreeMapLiberty } from "@/modules/map/providers/vietnam-style";
import { isPlayerProfilePath } from "@/modules/players/public-profile-path";

function pilotPolicy(nonce: string, secureOrigin: boolean) {
  const style = process.env.NEXT_PUBLIC_MAP_STYLE_URL
    ?? (process.env.NEXT_PUBLIC_MAP_PROVIDER === "leaflet" ? undefined : openFreeMapLiberty);
  const origins = new Set<string>();
  for (const source of [process.env.NEXT_PUBLIC_MAP_TILE_URL, style]) {
    const url = source && URL.parse(source);
    if (url && url.protocol === "https:" && !url.username && !url.password) origins.add(url.origin);
  }
  const imgOrigins = new Set<string>(origins);
  const supabaseOrigin = process.env.SUPABASE_URL && URL.parse(process.env.SUPABASE_URL);
  if (supabaseOrigin && supabaseOrigin.protocol === "https:" && !supabaseOrigin.username && !supabaseOrigin.password) {
    imgOrigins.add(supabaseOrigin.origin);
  }
  const sources = [...origins].map(origin => " " + origin).join("");
  const imgSources = [...imgOrigins].map(origin => " " + origin).join("");
  return [
    "default-src 'self'",
    "script-src 'self' 'nonce-" + nonce + "' 'strict-dynamic'",
    // React and MapLibre set inline style attributes for positions and sizes.
    "style-src 'self' 'unsafe-inline'",
    "connect-src 'self'" + sources,
    "img-src 'self' data: blob:" + imgSources,
    "font-src 'self'",
    "worker-src 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(secureOrigin ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

export async function proxy(request: NextRequest) {
  const config = authConfig();
  // These handlers set their own success/denial cache policy after the media
  // processor checks permission. Do not overwrite it with the page policy.
  const mediaRead = request.method === "GET" && /^\/api\/(?:profile\/(?:avatar|gallery\/[^/]+)|players\/avatar\/[^/]+\/[^/]+|games\/[^/]+\/cover|groups\/[^/]+\/photo|moderation\/(?:group-photos|covers|cover-review)\/[^/]+)$/.test(request.nextUrl.pathname);
  const nonce = process.env.SPORTMAP_PILOT === "true" && process.env.NODE_ENV === "production"
    ? btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))) : null;
  const policy = nonce ? pilotPolicy(nonce, config?.cookieOptions.secure === true) : null;
  const playerProfile = isPlayerProfilePath(request.nextUrl.pathname);
  function forward() {
    const headers = new Headers(request.headers);
    if (policy && nonce) {
      headers.set("Content-Security-Policy", policy);
      headers.set("x-nonce", nonce);
    }
    const next = NextResponse.next({ request: { headers } });
    if (policy) next.headers.set("Content-Security-Policy", policy);
    if (!mediaRead && (policy || playerProfile)) next.headers.set("Cache-Control", "private, no-store");
    return next;
  }
  const response = forward();
  if (!config) return response;
  function guestResponse(base: NextResponse) {
    // A streamed page redirect drops the original #slot/#pair fragment. Redirect
    // this entry point before streaming so the login form can preserve it.
    if (request.method !== "GET" || request.nextUrl.pathname !== "/my-games") return base;
    const target = request.nextUrl.clone();
    target.pathname = "/login";
    target.search = "?next=%2Fmy-games";
    const redirect = NextResponse.redirect(target);
    redirect.headers.set("Cache-Control", "private, no-store");
    if (policy) redirect.headers.set("Content-Security-Policy", policy);
    for (const cookie of base.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  const allCookies = request.cookies.getAll();
  if (!hasAuthCookie(allCookies)) return guestResponse(response);
  // A clearly valid access token needs no refresh. Skip building a Supabase client
  // (a large share of this Worker's CPU); pages and RPCs still verify the token.
  if (readFreshAccessToken(allCookies)) {
    if (!mediaRead) response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  let refreshed = response;
  const client = createServerClient(config.url, config.key, {
    cookieOptions: config.cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(updates) {
        const previous = refreshed.cookies.getAll();
        for (const cookie of updates) request.cookies.set(cookie.name, cookie.value);
        refreshed = forward();
        for (const cookie of previous) refreshed.cookies.set(cookie);
        for (const { name, value, options } of updates) refreshed.cookies.set(name, value, options);
        if (updates.length && !mediaRead) refreshed.headers.set("Cache-Control", "private, no-store");
      },
    },
  });
  // Keep the cookie fresh for Server Components. Pages verify the user and
  // account access, and media/RPC handlers verify the token and permissions.
  // The cookie's session object only informs the early guest redirect.
  const { data } = await client.auth.getSession();
  if (!data.session) return guestResponse(refreshed);
  if (!mediaRead) refreshed.headers.set("Cache-Control", "private, no-store");
  return refreshed;
}

export const config = {
  matcher: ["/", "/onboarding", "/feedback", "/login", "/forgot-password", "/register", "/admin/:path*", "/account/:path*", "/intents", "/groups/:path*", "/moderation", "/settings", "/my-games", "/notifications", "/players/:path*", "/games/:path*", "/privacy", "/api/live", "/api/feedback/:path*", "/api/profile/avatar", "/api/profile/gallery/:slot", "/api/games/:gameId/cover", "/api/groups/:groupId/photo", "/api/moderation/group-photos/:version", "/api/moderation/covers/:reportId", "/api/moderation/cover-review/:version", "/api/players/avatar/:profileId/:sport"],
};
