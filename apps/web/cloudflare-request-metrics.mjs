const discovery = new Set(["games", "venues", "places", "geocode", "regions", "play-area", "suggestions"]);
const account = new Set(["/login", "/register", "/forgot-password", "/account/delete"]);

function routeLabel(request) {
  const path = new URL(request.url).pathname.replace(/\/+$/, "") || "/";
  const post = request.method === "POST";
  if (post && path.startsWith("/api/discovery/")) {
    const segment = path.slice("/api/discovery/".length);
    if (discovery.has(segment)) return "discovery-" + segment;
  }
  if (post && account.has(path)) return "auth";
  if (post && ["/admin", "/admin/venues", "/moderation"].includes(path)) return "operations-action";
  if (path === "/") return "explore";
  if (/^\/games\/[a-zA-Z0-9-]{1,80}(?:\/(?:join|edit|attendance|expenses|handover))?$/.test(path)) return post ? "game-action" : "game-view";
  if (path === "/players") return post ? "player-action" : "player-search";
  return null;
}

export async function withRequestMetrics(request, env, handle, log = console.log) {
  if (env.SPORTMAP_REQUEST_METRICS_ENABLED !== "true") return handle();
  const route = routeLabel(request);
  if (!route) return handle();

  const id = crypto.randomUUID();
  const started = performance.now();
  const report = status => {
    const durationMs = Math.round((performance.now() - started) * 10) / 10;
    log(JSON.stringify({ event: "sportmap_request", route, status, durationMs, id }));
    return durationMs;
  };
  let response;
  try {
    response = await handle();
  } catch (error) {
    report(500);
    throw error;
  }
  const duration = report(response.status);
  const headers = new Headers(response.headers);
  headers.set("X-SportMap-Request", id);
  headers.append("Server-Timing", "sportmap;dur=" + duration);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
