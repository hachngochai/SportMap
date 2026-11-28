import {authConfig,hasAuthCookie} from "../auth/config.ts";
import {parseRequestCookies,readFreshAccessToken} from "../auth/cookie-session.ts";
import {revalidatedImage} from "./revalidated-image.ts";

// Cheap GET reads of private media are answered at the Worker edge, without
// booting Next.js. Anything unusual returns null so the Next.js handlers (which
// also refresh expiring sessions) stay the single fallback.
const privateHeaders = {"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const reply = (status:number) => new Response(null,{status,headers:privateHeaders});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const gameId = /^[a-zA-Z0-9-]{1,80}$/;
const sportSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const passthrough = [204,400,401,403,404,409,413,415,422,429];

type Target = {fn:string;headers:Record<string,string>;limit:number;publicRead?:boolean};

function routeFor(path:string,url:URL,env:NodeJS.ProcessEnv): Target|Response|null {
  let match: RegExpExecArray|null;
  if (path === "/api/profile/avatar") {
    if (env.SPORTMAP_AVATAR_ENABLED !== "true") return reply(404);
    return {fn:"sportmap-avatar",headers:{},limit:300*1024};
  }
  if ((match = /^\/api\/profile\/gallery\/([123])$/.exec(path))) {
    if (env.SPORTMAP_GALLERY_ENABLED !== "true") return reply(404);
    return {fn:"sportmap-profile-gallery",headers:{"X-Profile-Gallery-Slot":match[1]},limit:300*1024};
  }
  if ((match = /^\/api\/players\/avatar\/([^/]+)\/([^/]+)$/.exec(path))) {
    const [profile,sport] = [match[1],match[2]];
    if (env.SPORTMAP_FINDER_AVATAR_ENABLED !== "true" || !uuid.test(profile) || sport.length > 64 || !sportSlug.test(sport)) return reply(404);
    return {fn:"sportmap-finder-avatar",headers:{"X-Finder-Profile":profile,"X-Finder-Sport":sport},limit:300*1024};
  }
  if ((match = /^\/api\/games\/([^/]+)\/cover$/.exec(path))) {
    if (env.SPORTMAP_GAME_COVER_ENABLED !== "true" || !gameId.test(match[1])) return reply(404);
    const headers:Record<string,string> = {"X-Cover-Game":match[1]};
    const version = url.searchParams.get("version");
    if (version !== null) {
      if (!uuid.test(version)) return reply(400);
      headers["X-Cover-Version"] = version;
    }
    return {fn:"sportmap-game-cover",headers,limit:600*1024};
  }
  if ((match = /^\/api\/games\/([^/]+)\/public-cover\/([^/]+)$/.exec(path))) {
    if (env.SPORTMAP_GAME_COVER_ENABLED !== "true" || env.SPORTMAP_PUBLIC_GAME_COVER_ENABLED !== "true"
      || !gameId.test(match[1]) || !uuid.test(match[2])) return reply(404);
    return {fn:"sportmap-game-cover",headers:{"X-Cover-Public":"true","X-Cover-Game":match[1],"X-Cover-Version":match[2]},limit:600*1024,publicRead:true};
  }
  if ((match = /^\/api\/groups\/([^/]+)\/photo$/.exec(path))) {
    if (!uuid.test(match[1])) return reply(404);
    const headers:Record<string,string> = {"X-Photo-Group":match[1]};
    const version = url.searchParams.get("version");
    if (version !== null) {
      if (!uuid.test(version)) return reply(400);
      headers["X-Group-Version"] = version;
    }
    return {fn:"sportmap-group-photo",headers,limit:600*1024};
  }
  return null;
}

export async function workerMediaRead(request:Request,env:NodeJS.ProcessEnv,url:URL): Promise<Response|null> {
  if (request.method !== "GET") return null;
  const target = routeFor(url.pathname.replace(/\/+$/,""),url,env);
  if (!target) return null;
  if (target instanceof Response) return target;
  const config = authConfig(env);
  if (!config) return null;

  const headers = new Headers(target.headers);
  headers.set("apikey",config.key);
  if (!target.publicRead) {
    const cookies = parseRequestCookies(request.headers.get("Cookie"));
    if (!hasAuthCookie(cookies)) return reply(401);
    const token = readFreshAccessToken(cookies);
    if (!token) return null;
    headers.set("Authorization","Bearer " + token);
  }
  try {
    const response = await fetch(new URL("/functions/v1/" + target.fn,config.url),{
      method:"GET",headers,cache:"no-store",redirect:"manual",signal:AbortSignal.timeout(30_000),
    });
    // Never answer a conditional request before the processor checks current
    // permissions. The upstream fetch deliberately remains no-store.
    const image = await revalidatedImage(request,response,target.limit);
    if (image) return image;
    await response.body?.cancel().catch(() => {});
    return reply(passthrough.includes(response.status) ? response.status : 503);
  } catch {
    return reply(503);
  }
}
