function reject(status, retryAfter) {
  const headers = { "Cache-Control": "no-store" };
  if (retryAfter) headers["Retry-After"] = String(retryAfter);
  return new Response(null, { status, headers });
}

function unavailable(code) {
  console.error(JSON.stringify({ event: "sportmap_gateway", code }));
  return reject(503);
}

export async function checkGateway(request, env) {
  const url = new URL(request.url);
  if (env.DISCOVERY_SOURCE === "database" && (
    !env.APP_ORIGIN || !env.SPORTMAP_DB || env.SPORTMAP_RUNTIME !== "cloudflare"
    || env.SPORTMAP_PILOT !== "true" || env.SPORTMAP_AUTH_ENABLED !== "true"
    || !env.SUPABASE_URL || !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(env.SUPABASE_PUBLISHABLE_KEY ?? "")
  )) return unavailable("pilot_config");
  if (env.APP_ORIGIN && url.origin !== env.APP_ORIGIN) return reject(421);
  const method = request.method;
  const publicCoverRead = method === "GET" || method === "HEAD";
  if (!publicCoverRead && !["POST", "PUT", "DELETE"].includes(method)) return null;

  let path;
  try {
    path = decodeURI(url.pathname).replace(/\/+$/, "");
  } catch {
    return reject(400);
  }
  const search = method === "POST" && (/^\/api\/discovery\/(games|venues|places|geocode|regions|play-area|suggestions|recommendations)$/.test(path) || path === "/api/pilot/game-view" || path === "/admin" || path === "/moderation" || path === "/api/live");
  const feedback = method === "POST" && path === "/api/feedback";
  const otp = method === "POST" && (path === "/login" || path === "/register" || path === "/forgot-password" || path === "/account/delete" || path === "/api/auth/oauth");
  const mediaMutation = method === "PUT" || method === "DELETE";
  const profileMedia = mediaMutation && /^\/api\/profile\/(avatar|gallery\/[1-3])$/.test(path);
  const gameCover = mediaMutation && /^\/api\/games\/[a-zA-Z0-9-]{1,80}\/cover$/.test(path);
  const groupPhoto = (publicCoverRead || mediaMutation) && /^\/api\/(groups\/[a-fA-F0-9-]{36}\/photo|moderation\/group-photos\/[a-fA-F0-9-]{36})$/.test(path);
  const publicCover = publicCoverRead && /^\/api\/games\/[a-zA-Z0-9-]{1,80}\/public-cover\/[a-fA-F0-9-]{36}$/.test(path);
  if (!search && !otp && !profileMedia && !gameCover && !publicCover && !groupPhoto && !feedback) return null;
  if (search && Number(request.headers.get("Content-Length")) > 4096) return reject(413);
  if (feedback && Number(request.headers.get("Content-Length")) > 709052) return reject(413);
  if (profileMedia && Number(request.headers.get("Content-Length")) > 307200) return reject(413);
  if ((gameCover || groupPhoto) && Number(request.headers.get("Content-Length")) > 614400) return reject(413);

  const limiter = otp ? env.SPORTMAP_OTP_LIMIT : env.SPORTMAP_SEARCH_LIMIT;
  // Set by Cloudflare at ingress. Do not fall back to client-supplied forwarding headers.
  const key = request.headers.get("CF-Connecting-IP") || "unknown";
  if (!limiter) return unavailable("limiter_config");
  try {
    return (await limiter.limit({ key })).success ? null : reject(429, otp ? 60 : 10);
  } catch {
    return unavailable("limiter_unavailable");
  }
}
