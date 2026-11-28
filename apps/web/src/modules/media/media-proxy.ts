import { authConfig } from "@/modules/auth/config";
import { allowsAuthMutation, createAuthClient } from "@/modules/auth/server";
import { isPngContentType, PngTooLargeError, readPngBody } from "./png-body";
import { revalidatedImage } from "./revalidated-image";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const reply = (status: number) => new Response(null, { status, headers: privateHeaders });
const coverVersion = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function profileMedia(request: Request, slot?: string) {
  const isGallery = slot !== undefined;
  const enabled = isGallery ? process.env.SPORTMAP_GALLERY_ENABLED : process.env.SPORTMAP_AVATAR_ENABLED;
  if (enabled !== "true" || (isGallery && slot !== "1" && slot !== "2" && slot !== "3")) return reply(404);
  const headers = new Headers();
  if (isGallery) headers.set("X-Profile-Gallery-Slot", slot);
  return forwardMedia(request, isGallery ? "sportmap-profile-gallery" : "sportmap-avatar", headers, 300 * 1024);
}

export async function gameCover(request: Request, gameId: string) {
  if (process.env.SPORTMAP_GAME_COVER_ENABLED !== "true" || !/^[a-zA-Z0-9-]{1,80}$/.test(gameId)) return reply(404);
  const headers = new Headers({ "X-Cover-Game": gameId });
  if (request.method === "PUT") {
    if (request.headers.get("x-cover-consent") !== "true") return reply(400);
    headers.set("X-Cover-Consent", "true");
  }
  const version = request.method === "GET" ? new URL(request.url).searchParams.get("version") : null;
  if (version !== null) {
    if (!coverVersion.test(version)) return reply(400);
    headers.set("X-Cover-Version", version);
  }
  return forwardMedia(request, "sportmap-game-cover", headers, 600 * 1024);
}

export function publicCover(request: Request, gameId: string, version: string) {
  if (process.env.SPORTMAP_GAME_COVER_ENABLED !== "true" || process.env.SPORTMAP_PUBLIC_GAME_COVER_ENABLED !== "true"
    || !/^[a-zA-Z0-9-]{1,80}$/.test(gameId) || !coverVersion.test(version)) return reply(404);
  return forwardMedia(request, "sportmap-game-cover", new Headers({
    "X-Cover-Public": "true", "X-Cover-Game": gameId, "X-Cover-Version": version,
  }), 600 * 1024, true);
}

export function coverReview(request: Request, version: string) {
  if (process.env.SPORTMAP_GAME_COVER_ENABLED !== "true" || process.env.SPORTMAP_PUBLIC_GAME_COVER_ENABLED !== "true"
    || !coverVersion.test(version)) return reply(404);
  return forwardMedia(request, "sportmap-game-cover", new Headers({ "X-Cover-Review": version }), 600 * 1024);
}

export function groupPhoto(request: Request, group: string) {
  if (!coverVersion.test(group)) return reply(404);
  const headers = new Headers({ "X-Photo-Group": group });
  if (request.method === "PUT") {
    const subjects = request.headers.get("x-group-subjects") ?? "";
    if (request.headers.get("x-group-consent") !== "true"
      || (subjects && (subjects.length > 443 || !subjects.split(",").every(value => coverVersion.test(value))))) return reply(400);
    headers.set("X-Group-Consent", "true");
    headers.set("X-Group-Subjects", subjects);
  }
  if (request.method === "GET") {
    const version = new URL(request.url).searchParams.get("version");
    if (version !== null) {
      if (!coverVersion.test(version)) return reply(400);
      headers.set("X-Group-Version", version);
    }
  }
  return forwardMedia(request, "sportmap-group-photo", headers, 600 * 1024);
}

export function groupPhotoReview(request: Request, version: string) {
  if (!coverVersion.test(version)) return reply(404);
  return forwardMedia(request, "sportmap-group-photo", new Headers({ "X-Group-Review": version }), 600 * 1024);
}

export function reportedCover(request: Request, reportId: string) {
  if (process.env.SPORTMAP_GAME_COVER_ENABLED !== "true" || !/^[1-9][0-9]{0,17}$/.test(reportId)) return reply(404);
  return forwardMedia(request, "sportmap-game-cover", new Headers({ "X-Cover-Report": reportId }), 600 * 1024);
}

export function finderAvatar(request: Request, profile: string, sport: string) {
  if (process.env.SPORTMAP_FINDER_AVATAR_ENABLED !== "true"
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(profile)
    || sport.length > 64 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(sport)) return reply(404);
  return forwardMedia(request, "sportmap-finder-avatar",
    new Headers({ "X-Finder-Profile": profile, "X-Finder-Sport": sport }), 300 * 1024);
}

async function forwardMedia(request: Request, functionName: string, headers: Headers, byteLimit: number, publicRead = false) {
  const config = authConfig();
  if (!config) return reply(404);
  if (request.method !== "GET" && !await allowsAuthMutation()) return reply(403);

  try {
    // getSession only supplies the token. The processor authenticates it with
    // Supabase Auth before reading or changing media state.
    headers.set("apikey", config.key);
    if (!publicRead) {
      const client = await createAuthClient();
      if (!client) return reply(404);
      const { data } = await client.auth.getSession();
      if (!data.session) return reply(401);
      headers.set("Authorization", "Bearer " + data.session.access_token);
    }
    let body: Uint8Array<ArrayBuffer> | undefined;
    if (request.method === "PUT") {
      const requestKey = request.headers.get("x-avatar-request");
      if (!isPngContentType(request.headers)) return reply(415);
      if (!request.body || !requestKey) return reply(400);
      if (Number(request.headers.get("content-length")) > byteLimit) return reply(413);
      try {
        body = await readPngBody(request.body, byteLimit);
      } catch (error) {
        if (error instanceof PngTooLargeError) return reply(413);
        throw error;
      }
      headers.set("Content-Type", "image/png");
      headers.set("X-Avatar-Request", requestKey);
    }
    const response = await fetch(new URL("/functions/v1/" + functionName, config.url), {
      method: request.method, headers, body, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(30_000),
    });
    // Never answer a conditional request before the processor checks current
    // permissions. The upstream fetch deliberately remains no-store.
    const image = await revalidatedImage(request, response, byteLimit);
    if (image) return image;
    await response.body?.cancel().catch(() => {});
    return reply([204, 400, 401, 403, 404, 409, 413, 415, 422, 429].includes(response.status) ? response.status : 503);
  } catch {
    return reply(503);
  }
}
