import { createHash } from "node:crypto";
import { request } from "@playwright/test";
import { QaBlockedError } from "./blocked.mjs";
import { actorSession, browserState, load, safeFailure, saveManifest } from "./lib.mjs";

const gameSlug = /^[a-zA-Z0-9-]{1,80}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
class SignedMediaError extends Error {}

export function selectMediaSmokeFixtures(manifest, settings) {
  if (!settings || typeof settings.gameId !== "string" || !gameSlug.test(settings.gameId) || ![1, 2, 3].includes(settings.gallerySlot)) {
    throw new QaBlockedError("Configure the prepared media fixture game and gallery slot.");
  }
  const ids = [settings.host, settings.member, settings.outsider];
  if (new Set(ids).size !== 3 || ids.some((id) => typeof id !== "string" || !/^U\d{3}$/.test(id))) {
    throw new QaBlockedError("Select three distinct synthetic actors from the active run.");
  }
  const indexes = ids.map((id) => manifest.actors.findIndex((actor) =>
    actor.logicalId === id && actor.email === `e2e-${manifest.runId}-${id.toLowerCase()}@sportmap.test`
      && typeof actor.uuid === "string" && uuid.test(actor.uuid) && !manifest.deletedActors.includes(id),
  ));
  if (indexes.includes(-1) || new Set(indexes.map((index) => manifest.actors[index].uuid)).size !== 3
    || !manifest.games.some((game) => game.id === settings.gameId && game.host === manifest.actors[indexes[0]].uuid)) {
    throw new QaBlockedError("The game and all three accounts must belong to the active synthetic run.");
  }
  return { indexes, gameId: settings.gameId, gallerySlot: settings.gallerySlot };
}

async function privateImage(http, path, status, label, dimensions) {
  const response = await http.get(path);
  try {
    if (response.status() !== status) throw new SignedMediaError(`${label} returned HTTP ${response.status()}, expected ${status}.`);
    const headers = response.headers();
    const cache = (headers["cache-control"] ?? "").toLowerCase().split(",").map((directive) => directive.trim());
    if (!cache.includes("private") || !(dimensions ? cache.includes("no-cache") && cache.includes("must-revalidate") && headers.vary?.toLowerCase().includes("cookie") && headers.etag : cache.includes("no-store"))) throw new SignedMediaError(label + " has an unsafe cache policy.");
    if (!dimensions) {
      if ((await response.body()).length !== 0) throw new SignedMediaError(label + " returned a denial with a response body.");
      return;
    }
    const [width, height, maxBytes] = dimensions;
    const body = await response.body();
    if (headers["content-type"] !== "image/png" || body.length < 33 || body.length > maxBytes
      || !body.subarray(0, 8).equals(signature) || body.readUInt32BE(8) !== 13
      || body.toString("ascii", 12, 16) !== "IHDR"
      || body.readUInt32BE(16) !== width || body.readUInt32BE(20) !== height) {
      throw new SignedMediaError(label + " returned an invalid normalized PNG.");
    }
    return createHash("sha256").update(body).digest("hex");
  } finally {
    await response.dispose();
  }
}

export async function checkSignedMediaReads({ origin, gameId, gallerySlot, sessions }) {
  if (typeof gameId !== "string" || !gameSlug.test(gameId) || ![1, 2, 3].includes(gallerySlot)
    || sessions.length !== 3 || sessions.some(({ email }) => !email?.endsWith("@sportmap.test"))) {
    throw new Error("Invalid signed media fixture.");
  }
  const contexts = [];
  async function open(storageState) {
    const http = await request.newContext({ baseURL: origin, storageState, maxRedirects: 0, timeout: 10000 });
    contexts.push(http);
    return http;
  }
  try {
    for (const [index, { state, email }] of sessions.entries()) {
      const http = await open(state);
      const account = await http.get("/account");
      try {
        if (account.status() !== 200 || !(await account.text()).includes(email)) {
          throw new SignedMediaError(`Signed media account ${index + 1} did not resolve the expected synthetic identity.`);
        }
      } finally {
        await account.dispose();
      }
    }
    const [host, member, outsider] = contexts;
    // Keep Cloudflare Access for the guest check, with no SportMap session.
    const guest = await open({ cookies: sessions[0].state.cookies.filter(({ name }) =>
      name.startsWith("CF_") || name.startsWith("__cf")), origins: [] });
    const avatar = "/api/profile/avatar";
    const gallery = "/api/profile/gallery/" + gallerySlot;
    const cover = "/api/games/" + gameId + "/cover";
    const square = [256, 256, 300 * 1024];
    const wide = [512, 288, 600 * 1024];
    await privateImage(member, avatar, 200, "Owner avatar", square);
    await privateImage(member, gallery, 200, "Owner gallery", square);
    await privateImage(outsider, avatar, 404, "Outsider's empty avatar");
    await privateImage(outsider, gallery, 404, "Outsider's empty gallery slot");
    const hostCover = await privateImage(host, cover, 200, "Host cover", wide);
    const memberCover = await privateImage(member, cover, 200, "Confirmed member cover", wide);
    if (hostCover !== memberCover) throw new SignedMediaError("Host and confirmed member read different cover versions.");
    await privateImage(outsider, cover, 404, "Outsider cover");
    for (const path of [avatar, gallery, cover]) await privateImage(guest, path, 401, "Guest media");
  } finally {
    await Promise.all(contexts.map((http) => http.dispose()));
  }
}

export async function runHostedMediaSmoke() {
  const state = await load();
  const { config, manifest } = state;
  if (config.target !== "hosted") throw new Error("Hosted staging target required.");
  const name = "Signed media reads and private denials";
  let result;
  try {
    const { indexes, gameId, gallerySlot } = selectMediaSmokeFixtures(manifest, config.mediaSmoke);
    const sessions = [];
    for (const index of indexes) {
      const actor = await actorSession(state, index, { existingOnly: true });
      if (!actor) throw new QaBlockedError("A prepared synthetic session is missing.");
      sessions.push({ state: await browserState(state, actor), email: actor.actor.email });
    }
    await checkSignedMediaReads({ origin: config.origin, gameId, gallerySlot, sessions });
    result = { name, environment: "hosted", status: "PASS" };
    console.log("PASS " + name);
  } catch (error) {
    // Transport errors can include request headers, including saved session cookies.
    const failure = error instanceof QaBlockedError || error instanceof SignedMediaError
      ? error : new Error("Signed media smoke could not open a prepared session or complete a request.");
    result = { name, environment: "hosted", status: failure.code === "QA_BLOCKED" ? "BLOCKED" : "FAIL", error: safeFailure(failure) };
    throw failure;
  } finally {
    if (result) {
      manifest.results.push(result);
      await saveManifest(state);
    }
  }
}
