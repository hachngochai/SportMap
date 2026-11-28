import { avatarByteLimit, coverByteLimit, MediaTooLargeError, normalizeAvatar, normalizeCover, readBytes, sha256 } from "./profile-png.ts";

type Config = { url: string; publishable: string; secret: string; cleanupToken?: string; publicCoverEnabled?: boolean };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const bucket = "/storage/v1/object/sportmap-avatars";
const cache = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const reply = (status: number) => new Response(null, { status, headers: cache });
const key = (id: string) => id + ".png";
const isUuid = (value: unknown): value is string => typeof value === "string" && uuid.exec(value)?.[0] === value;

async function discardBody(response: Response) {
  await response.body?.cancel().catch(() => {});
}

export function createProfileMediaHandler(config: Config, mode: "avatar" | "gallery" | "cover" | "finder-avatar" | "group-photo") {
  const isCover = mode === "cover";
  const isGroup = mode === "group-photo";
  const isFinder = mode === "finder-avatar";
  const byteLimit = isCover || isGroup ? coverByteLimit : avatarByteLimit;
  const normalize = isCover || isGroup ? normalizeCover : normalizeAvatar;
  const prefix = isGroup ? "group_photo" : isCover ? "cover" : "avatar";
  const serviceHeaders = {
    apikey: config.secret,
    ...(config.secret.startsWith("sb_secret_") ? {} : { Authorization: "Bearer " + config.secret }),
  };

  function send(path: string, options: RequestInit) {
    return fetch(new URL(path, config.url), { ...options, redirect: "error", signal: AbortSignal.timeout(8000) });
  }

  async function rpc<T>(action: string, values: object = {}) {
    const response = await send(`/rest/v1/rpc/sportmap_${prefix}_${action}`, {
      method: "POST", headers: { ...serviceHeaders, "Content-Type": "application/json" }, body: JSON.stringify(values),
    });
    if (!response.ok) {
      await discardBody(response);
      throw new Error("Media RPC failed");
    }
    return (response.status === 204 ? null : await response.json()) as T;
  }

  async function download(id: string) {
    const response = await send("/storage/v1/object/authenticated/sportmap-avatars/" + key(id), {
      headers: serviceHeaders,
    });
    if (!response.ok) {
      await discardBody(response);
      throw new Error("Avatar object unavailable");
    }
    return readBytes(response.body, byteLimit);
  }

  async function readImage(action: string, lookup: object) {
    const id = await rpc<unknown>(action, lookup);
    if (id === null) return reply(404);
    if (!isUuid(id)) throw new Error("Invalid media ID");
    const image = await download(id);
    if (await rpc(action, lookup) !== id) return reply(404);
    return new Response(image, { headers: { ...cache, "Content-Type": "image/png" } });
  }

  async function upload(request: Request, scope: { actor: string; media_slot?: number; target_game?: string; target_group?: string }) {
    if (request.headers.get("content-type") !== "image/png") return reply(415);
    const requestKey = request.headers.get("x-avatar-request");
    if (!isUuid(requestKey)) return reply(400);
    if (isCover && request.headers.get("x-cover-consent") !== "true") return reply(400);
    const rawSubjects = request.headers.get("x-group-subjects");
    const subjects = rawSubjects ? rawSubjects.split(",") : [];
    if (isGroup && (request.headers.get("x-group-consent") !== "true" || subjects.length > 12 || !subjects.every(isUuid))) return reply(400);
    if (Number(request.headers.get("content-length")) > byteLimit) return reply(413);

    let bytes;
    try {
      bytes = await readBytes(request.body, byteLimit);
    } catch (error) {
      return reply(error instanceof MediaTooLargeError ? 413 : 400);
    }
    let image;
    try {
      image = await normalize(bytes);
    } catch (error) {
      return reply(error instanceof MediaTooLargeError ? 413 : 422);
    }
    const digest = await sha256(image);
    const reservation = await rpc<{ state: string; id?: string }>("begin", {
      ...scope, request_key: requestKey, png_digest: digest,
      ...(isCover ? { consent: true } : isGroup ? { consent: true, subjects } : {}),
    });
    if (reservation.state === "limited") return reply(429);
    if (reservation.state === "forbidden") return reply(403);
    if (reservation.state === "unavailable") return reply(404);
    if (reservation.state === "busy" || reservation.state === "conflict") return reply(409);
    if (!isUuid(reservation.id) || !["pending", "active"].includes(reservation.state)) throw new Error("Invalid reservation");
    if (reservation.state === "active") return reply(204);

    const response = await send(bucket + "/" + key(reservation.id), {
      method: "POST",
      headers: { ...serviceHeaders, "Content-Type": "image/png", "Cache-Control": "no-store", "x-upsert": "false" },
      body: image,
    });
    await discardBody(response);
    // A retry may find the immutable object already uploaded, including after a
    // timeout between Storage and Postgres. Activate only matching bytes.
    if (!response.ok && await sha256(await download(reservation.id)) !== digest) return reply(409);
    const activated = await rpc<boolean>("activate", {
      actor: scope.actor, object_key: reservation.id,
      ...(isCover ? { target_game: scope.target_game } : isGroup ? { target_group: scope.target_group } : {}),
    });
    return reply(activated ? 204 : 409);
  }

  async function cleanup(request: Request) {
    const token = config.cleanupToken;
    const submitted = request.headers.get("x-avatar-cleanup");
    if (!token || !/^[a-f0-9]{64}$/.test(token) || submitted?.length !== token.length) return reply(401);
    let difference = 0;
    for (let i = 0; i < token.length; i++) difference |= token.charCodeAt(i) ^ submitted.charCodeAt(i);
    if (difference) return reply(401);
    const ids = await rpc<unknown>("cleanup");
    if (!Array.isArray(ids) || ids.length > 20 || !ids.every(isUuid)) throw new Error("Invalid cleanup batch");
    if (ids.length === 0) return reply(204);

    const response = await send(bucket, {
      method: "DELETE", headers: { ...serviceHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ prefixes: ids.map(key) }),
    });
    await discardBody(response);
    if (!response.ok) throw new Error("Avatar removal failed");
    await rpc("cleanup", { removed: ids });
    return reply(204);
  }

  return async function handle(request: Request): Promise<Response> {
    try {
      if (request.method === "POST" && mode === "avatar") return await cleanup(request);
      if (!["GET", "PUT", "DELETE"].includes(request.method)) return reply(405);
      if (isFinder && request.method !== "GET") return reply(405);
      const profile = request.headers.get("x-finder-profile");
      const sport = request.headers.get("x-finder-sport");
      if (isFinder && (!isUuid(profile) || !sport || sport.length > 64 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(sport))) return reply(400);
      const slot = request.headers.get("x-profile-gallery-slot");
      if (mode === "gallery" && slot !== "1" && slot !== "2" && slot !== "3") return reply(400);
      const game = request.headers.get("x-cover-game");
      const report = isCover ? request.headers.get("x-cover-report") : null;
      const version = isCover ? request.headers.get("x-cover-version") : null;
      const review = isCover ? request.headers.get("x-cover-review") : null;
      const group = isGroup ? request.headers.get("x-photo-group") : null;
      const groupVersion = isGroup ? request.headers.get("x-group-version") : null;
      const groupReview = isGroup ? request.headers.get("x-group-review") : null;
      if (isGroup && (groupReview !== null
        ? request.method !== "GET" || group !== null || groupVersion !== null || !isUuid(groupReview)
        : !isUuid(group) || (groupVersion !== null && (request.method !== "GET" || !isUuid(groupVersion))))) return reply(400);
      if (isCover && request.headers.get("x-cover-public") === "true") {
        if (!config.publicCoverEnabled || request.method !== "GET" || !game || !/^[a-zA-Z0-9-]{1,80}$/.test(game)
          || !isUuid(version) || report !== null || review !== null) return reply(404);
        return await readImage("public", { target_game: game, version_key: version });
      }
      if (report !== null) {
        if (request.method !== "GET" || !/^[1-9][0-9]{0,17}$/.test(report) || game !== null || version !== null || review !== null) return reply(400);
      } else if (review !== null) {
        if (!config.publicCoverEnabled || request.method !== "GET" || !isUuid(review) || game !== null || version !== null) return reply(404);
      } else if (isCover && (!game || !/^[a-zA-Z0-9-]{1,80}$/.test(game)
        || (version !== null && (request.method !== "GET" || !isUuid(version))))) {
        return reply(400);
      }
      const authorization = request.headers.get("authorization");
      if (!authorization?.startsWith("Bearer ")) return reply(401);
      const response = await send("/auth/v1/user", { headers: { apikey: config.publishable, authorization } });
      if (!response.ok) {
        await discardBody(response);
        return reply(response.status === 401 || response.status === 403 ? 401 : 503);
      }
      const user = await response.json() as { id?: string; is_anonymous?: boolean };
      if (!isUuid(user.id) || user.is_anonymous) return reply(401);
      const access = await send("/rest/v1/rpc/sportmap_account_access", { method: "POST", headers: { apikey: config.publishable, authorization, "Content-Type": "application/json" }, body: "{}" });
      if (!access.ok) {
        await discardBody(access);
        return reply(503);
      }
      if (await access.json() !== true) return reply(403);
      if (review !== null) return await readImage("review_image", { actor: user.id, version_key: review });
      if (groupReview !== null) return await readImage("review_image", { actor: user.id, version_key: groupReview });

      const scope = game && isCover ? { actor: user.id, target_game: game }
        : group && isGroup ? { actor: user.id, target_group: group }
          : mode === "gallery" ? { actor: user.id, media_slot: Number(slot) } : { actor: user.id };
      if (request.method === "PUT") return await upload(request, scope);
      if (request.method === "DELETE") {
        const removed = await rpc("remove", scope);
        return reply(isGroup && removed !== true ? 404 : 204);
      }
      if (isGroup) return await readImage("current", { ...scope, version_key: groupVersion });
      const action = isFinder ? "finder_current" : report !== null ? "reported" : version !== null ? "version" : "current";
      const lookup = isFinder ? { actor: user.id, target_profile: profile, target_sport: sport }
        : report !== null ? { actor: user.id, report_key: report }
        : version !== null ? { ...scope, version_key: version } : scope;
      return await readImage(action, lookup);
    } catch {
      console.error("SportMap profile media operation failed.");
      return reply(503);
    }
  };
}
