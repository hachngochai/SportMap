import { checkGateway } from "./cloudflare-gateway.mjs";
import { runScheduledMediaCleanup } from "./cloudflare-media-cleanup.mjs";
import { withRequestMetrics } from "./cloudflare-request-metrics.mjs";
import { securityHeaders } from "./security-headers.ts";
import { hasAuthCookie } from "./src/modules/auth/config.ts";
import { isPlayerProfilePath } from "./src/modules/players/public-profile-path.ts";

const guestRoutes = new Set([
  "/players", "/my-games", "/notifications", "/account", "/account/edit",
  "/account/delete", "/account/pickleball-rating", "/admin", "/admin/feedback", "/admin/operations", "/moderation",
  "/intents", "/groups",
]);

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(securityHeaders)) headers.set(key, value);
  return new Response(response.body, {status:response.status,statusText:response.statusText,headers});
}

function guestNavigation(request, env, url) {
  if (request.method !== "GET" || env.SPORTMAP_AUTH_ENABLED !== "true" || env.DISCOVERY_SOURCE !== "database" ||
      request.headers.has("RSC")) return null;
  const onboarding = url.pathname === "/onboarding" && env.SPORTMAP_V6_ENABLED === "true";
  if (!onboarding && !guestRoutes.has(url.pathname) && !isPlayerProfilePath(url.pathname)) return null;
  const destination = url.pathname + (url.search || (onboarding ? "?next=%2F" : ""));
  if (destination.length > 2000) return null;
  const cookies = (request.headers.get("Cookie") ?? "").split(";").map(part => ({name: part.split("=",1)[0].trim()}));
  if (hasAuthCookie(cookies)) return null;
  const target = new URL("/login",url.origin);
  target.searchParams.set("next",destination);
  return new Response(null,{status:307,headers:{Location:target.href,"Cache-Control":"private, no-store",Vary:"Cookie"}});
}

export default {
  scheduled(controller, env) {
    return runScheduledMediaCleanup(controller, env);
  },
  async fetch(request, env, ctx) {
    return withRequestMetrics(request, env, async () => {
      const rejection = await checkGateway(request, env);
      if (rejection) return withSecurityHeaders(rejection);
      const url = new URL(request.url);
      if (request.method === "POST" && url.pathname === "/api/live") {
        const {workerLive} = await import("./src/modules/live/worker.ts");
        return withSecurityHeaders(await workerLive(request,env));
      }
      // Cheap API reads skip Next.js entirely (Workers Free allows 10 ms CPU per
      // request). Each handler returns null to defer to the Next.js route.
      if (request.method === "GET" && url.pathname.startsWith("/api/")) {
        const {workerMediaRead} = await import("./src/modules/media/worker-media.ts");
        const media = await workerMediaRead(request,env,url);
        if (media) return withSecurityHeaders(media);
      }
      if (request.method === "POST" && url.pathname.startsWith("/api/discovery/")) {
        const {workerDiscovery} = await import("./src/modules/map/worker-discovery.ts");
        const discovery = await workerDiscovery(request,env,ctx,url);
        if (discovery) return withSecurityHeaders(discovery);
      }
      const redirect = guestNavigation(request,env,url);
      if (redirect) return withSecurityHeaders(redirect);
      const {default:nextWorker} = await import("./.open-next/worker.js");
      return nextWorker.fetch(request, env, ctx);
    });
  },
};
