import {authConfig,hasAuthCookie} from "../auth/config.ts";
import {parseRequestCookies,readFreshAccessToken} from "../auth/cookie-session.ts";
import {liveReply,liveResponse} from "./response.ts";

export async function workerLive(request:Request,env:NodeJS.ProcessEnv) {
  const config = authConfig(env);
  if (!config || request.headers.get("Origin") !== config.origin) return liveReply({status:"session"},403);
  if (env.SPORTMAP_V6_ENABLED !== "true" || env.SPORTMAP_V6_LIVE_ENABLED !== "true") return liveReply({status:"disabled"},404);
  const cookies = parseRequestCookies(request.headers.get("Cookie"));
  if (!hasAuthCookie(cookies)) return liveReply({status:"session"},401);
  const allowStream = env.SPORTMAP_V6_LIVE_TRANSPORT !== "periodic";
  const shortStream = env.SPORTMAP_RUNTIME === "cloudflare";

  // Fast path: a valid access token needs no client and no refresh, so the
  // snapshot is a single PostgREST call that validates the JWT and session.
  const accessToken = readFreshAccessToken(cookies);
  if (accessToken) return liveResponse(request,{accessToken},config,undefined,allowStream,shortStream);

  // Slow path: expired or unreadable cookie. Refresh through Supabase and send
  // the rotated cookies back before any streamed body.
  const {createServerClient,serializeCookieHeader} = await import("@supabase/ssr");
  const store = new Map(cookies.map(({name,value})=>[name,value??""]));
  const headers = new Headers();
  const client = createServerClient(config.url,config.key,{
    auth:{autoRefreshToken:false},
    cookieOptions:config.cookieOptions,
    cookies:{
      getAll() { return [...store].map(([name,value])=>({name,value})); },
      setAll(updates) {
        for (const {name,value,options} of updates) {
          store.set(name,value);
          headers.append("Set-Cookie",serializeCookieHeader(name,value,options));
        }
      },
    },
  });
  // PostgREST validates the JWT. The RPC checks the account and auth.sessions
  // row on every snapshot, including when a client still holds an old token.
  return liveResponse(request,client,config,headers,allowStream,shortStream);
}
