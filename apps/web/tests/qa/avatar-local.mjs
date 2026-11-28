import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { chromium, devices, expect, webkit } from "@playwright/test";
import { browserState, sdk } from "./lib.mjs";
import { verifyGameCover } from "./game-cover-local.mjs";
import { verifyFinderAvatar } from "./finder-avatar-local.mjs";
import { verifySportGroups } from "./groups-local.mjs";
import { verifyPilotJourneys } from "./pilot-journeys-local.mjs";
import { probeMediaReads } from "./media-load-local.mjs";
import { checkPilotFeatures, pilotFlags } from "../../scripts/check-pilot-features.mjs";
import postgres from "postgres";

const root = new URL("../../../../", import.meta.url);
const env = parseEnv(await readFile(process.argv[2], "utf8"));
const supabaseUrl = "http://127.0.0.1:57321";
const origin = "http://127.0.0.1:3510";
const database = new URL(env.DB_URL);
assert.equal(env.API_URL, supabaseUrl, "Expected the isolated avatar QA gateway");
assert.equal(database.hostname, "127.0.0.1");
assert.equal(database.port, "57322");
assert.equal(database.pathname, "/postgres");
const cleanupToken = process.env.SPORTMAP_AVATAR_CLEANUP_TOKEN;
assert.ok(/^[a-f0-9]{64}$/.test(cleanupToken ?? ""), "Missing local cleanup token");
const config = { target: "local", origin, supabaseUrl, publishableKey: env.PUBLISHABLE_KEY };
const admin = sdk(config, env.SECRET_KEY);
const db = postgres(database.href, { max: 1 });
const functionUrl = supabaseUrl + "/functions/v1/sportmap-avatar";
const endpoint = origin + "/api/profile/avatar";
const galleryFunctionUrl = supabaseUrl + "/functions/v1/sportmap-profile-gallery";
const galleryEndpoint = origin + "/api/profile/gallery/";
const clients = [];
let web;

async function actor() {
  const email = "avatar-" + randomUUID() + "@sportmap.test";
  const created = await admin.auth.admin.createUser({ email, email_confirm: true });
  assert.ok(!created.error, "Could not create synthetic avatar actor");
  const generated = await admin.auth.admin.generateLink({ type: "magiclink", email });
  assert.ok(!generated.error, "Could not create a local session");
  const client = sdk(config);
  const verified = await client.auth.verifyOtp({ type: "magiclink", token_hash: generated.data.properties.hashed_token });
  assert.ok(verified.data.session, "Could not authenticate synthetic avatar actor");
  const identity = { actor: { uuid: verified.data.user.id, email }, session: verified.data.session, client };
  clients.push(identity);
  return identity;
}

function invoke(identity, method, body, request = randomUUID(), slot) {
  return fetch(slot === undefined ? functionUrl : galleryFunctionUrl, {
    method, body, headers: {
      apikey: config.publishableKey,
      ...(identity ? { Authorization: "Bearer " + identity.session.access_token } : {}),
      ...(body ? { "Content-Type": "image/png", "X-Avatar-Request": request } : {}),
      ...(slot === undefined ? {} : { "X-Profile-Gallery-Slot": String(slot) }),
    }, signal: AbortSignal.timeout(30_000),
  });
}

async function runCleanup(flags, token = cleanupToken) {
  const script = fileURLToPath(new URL("scripts/cleanup-media.mjs", root));
  const child = spawn(process.execPath, [script, ...flags], {
    env: {
      SPORTMAP_MEDIA_SUPABASE_URL: supabaseUrl,
      SPORTMAP_MEDIA_PUBLISHABLE_KEY: config.publishableKey,
      SPORTMAP_AVATAR_CLEANUP_TOKEN: token,
    },
    stdio: "ignore",
  });
  const [status] = await once(child, "exit");
  return status;
}

try {
  const seed = await readFile(new URL("supabase/seed.sql", root), "utf8");
  await db.unsafe(seed);
  await db`update sportmap.countries set public_game_covers_enabled = true, sport_groups_enabled = true,
    group_photos_enabled = true, pilot_journeys_enabled = true where code = 'VN'`;
  const password = randomBytes(24).toString("hex");
  await db.unsafe("do $$ begin if not exists(select from pg_roles where rolname='avatar_qa_web') then create role avatar_qa_web login; end if; end $$; alter role avatar_qa_web password '" + password + "'; grant sportmap_discovery_reader to avatar_qa_web;");
  await db.unsafe("alter role avatar_qa_web set default_transaction_read_only=on;");
  const reader = new URL(database);
  reader.username = "avatar_qa_web";
  reader.password = password;
  const flags = {
    DISCOVERY_WAITLIST_ENABLED: "true", SPORTMAP_AVATAR_ENABLED: "true", SPORTMAP_GALLERY_ENABLED: "true",
    SPORTMAP_GAME_COVER_ENABLED: "true", SPORTMAP_PUBLIC_GAME_COVER_ENABLED: "true", SPORTMAP_FINDER_AVATAR_ENABLED: "true",
    SPORTMAP_GROUPS_ENABLED: "true", SPORTMAP_GROUP_PHOTOS_ENABLED: "true",
    SPORTMAP_PILOT_JOURNEY_KEY: randomBytes(32).toString("hex"),
  };
  const readerSql = postgres(reader.href, { max: 1 });
  try {
    await checkPilotFeatures(readerSql, new URL(supabaseUrl), config.publishableKey, pilotFlags(flags));
    console.log("Pilot feature preflight passed with the read-only login and local Edge Functions");
  } finally {
    await readerSql.end();
  }
  web = spawn(process.execPath, [
    fileURLToPath(new URL("apps/web/node_modules/next/dist/bin/next", root)),
    "start", "--hostname", "127.0.0.1", "--port", "3510",
  ], {
    cwd: fileURLToPath(new URL("apps/web/", root)),
    env: {
      PATH: process.env.PATH, NODE_ENV: "production", DISCOVERY_SOURCE: "database", SPORTMAP_PILOT: "true",
      SPORTMAP_AUTH_ENABLED: "true", ...flags,
      APP_ORIGIN: origin, SUPABASE_URL: supabaseUrl, SUPABASE_PUBLISHABLE_KEY: config.publishableKey,
      DATABASE_URL: reader.href,
    },
    stdio: ["ignore", "ignore", "inherit"],
  });
  for (let attempt = 0; ; attempt++) {
    if (await fetch(origin + "/login").then((result) => result.ok, () => false)) break;
    assert.ok(attempt < 80 && web.exitCode === null, "Avatar QA web did not start");
    await delay(200);
  }

  const owner = await actor(), viewer = await actor();
  assert.equal((await fetch(endpoint)).status, 401);
  assert.equal((await fetch(galleryEndpoint + "1")).status, 401);
  assert.equal((await fetch(galleryEndpoint + "4")).status, 404);
  assert.equal((await invoke(owner, "GET", undefined, undefined, 0)).status, 400);
  assert.equal((await invoke(null, "GET")).status, 401);
  assert.equal((await invoke(owner, "PUT", "<svg/>")).status, 422);
  assert.equal((await invoke(owner, "PUT", Buffer.alloc(307201))).status, 413);
  const storageState = await browserState({ config }, owner);
  for (const directory of ["avatar", "gallery"]) {
    await mkdir(new URL(".local/qa/" + directory + "/", root), { recursive: true });
  }
  let normalized;
  for (const [browserType, device, slot] of [[chromium, "Pixel 7", 1], [webkit, "iPhone 13", 2]]) {
    const browser = await browserType.launch();
    try {
      const context = await browser.newContext({ ...devices[device], baseURL: origin, storageState });
      const page = await context.newPage();
      await page.goto("/players/profile");
      const panel = page.getByRole("region", { name: "Ảnh đại diện", exact: true });
      const image = await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 480;
        canvas.height = 320;
        const context = canvas.getContext("2d");
        context.fillStyle = "#075b45";
        context.fillRect(0, 0, 480, 320);
        context.fillStyle = "#eee";
        context.fillRect(120, 80, 240, 160);
        return canvas.toDataURL("image/png").split(",")[1];
      });
      await panel.locator('input[type="file"]').setInputFiles({ name: "avatar-fixture.png", mimeType: "image/png", buffer: Buffer.from(image, "base64") });
      await expect(panel.getByRole("img", { name: "Ảnh xem trước" })).toBeVisible();
      await panel.getByRole("button", { name: "Lưu ảnh" }).click();
      await expect(panel.getByText("Đã lưu ảnh đại diện.")).toBeVisible();
      await expect(page.locator("header img")).toBeVisible();
      await expect.poll(()=>page.locator("header img").evaluate(image=>image.complete && image.naturalWidth>0)).toBe(true);
      const read = await context.request.get(endpoint);
      assert.equal(read.status(), 200);
      assert.match(read.headers()["cache-control"], /no-cache.*must-revalidate/);
      normalized = await read.body();
      assert.equal(normalized.readUInt32BE(16), 256);
      assert.equal(normalized.readUInt32BE(20), 256);
      if (slot === 1) await probeMediaReads("own-avatar", context.request, endpoint);
      assert.equal((await context.request.delete(endpoint, { headers: { Origin: "https://outside.test" } })).status(), 403);
      await expect(panel.getByRole("button", { name: "Gỡ ảnh" })).toBeVisible();
      await panel.screenshot({ path: fileURLToPath(new URL(".local/qa/avatar/" + browserType.name() + ".png", root)) });
      await panel.getByRole("button", { name: "Gỡ ảnh" }).click();
      await expect(panel.getByText("Đã gỡ ảnh đại diện.")).toBeVisible();
      await expect(page.locator("header img")).toHaveCount(0);
      assert.equal((await context.request.get(endpoint)).status(), 404);
      console.log("Avatar UI passed: " + device);

      await page.getByText("Bộ ảnh thể thao", { exact: true }).click();
      const gallery = page.getByRole("region", { name: "Ảnh thể thao " + slot });
      await gallery.locator('input[type="file"]').setInputFiles({
        name: "gallery-fixture.png", mimeType: "image/png", buffer: Buffer.from(image, "base64"),
      });
      await expect(gallery.getByRole("img", { name: "Ảnh xem trước" })).toBeVisible();
      await gallery.getByRole("button", { name: "Lưu ảnh" }).click();
      await expect(gallery.getByText("Đã lưu ảnh thể thao.")).toBeVisible();
      const galleryRead = await context.request.get(galleryEndpoint + slot);
      assert.equal(galleryRead.status(), 200);
      assert.deepEqual(await galleryRead.body(), normalized);
      assert.match(galleryRead.headers()["cache-control"], /no-cache.*must-revalidate/);
      if (slot === 1) await probeMediaReads("own-gallery", context.request, galleryEndpoint + slot);
      assert.equal((await context.request.get(endpoint)).status(), 404);
      assert.equal((await context.request.delete(galleryEndpoint + slot, { headers: { Origin: "https://outside.test" } })).status(), 403);
      await page.reload();
      await page.getByText("Bộ ảnh thể thao", { exact: true }).click();
      await gallery.scrollIntoViewIfNeeded();
      await expect(gallery.getByRole("button", { name: "Gỡ ảnh" })).toBeVisible();
      await gallery.screenshot({ path: fileURLToPath(new URL(".local/qa/gallery/" + browserType.name() + ".png", root)) });
      if (slot === 1) {
        await gallery.getByRole("button", { name: "Gỡ ảnh" }).click();
        await expect(gallery.getByText("Đã gỡ ảnh thể thao.")).toBeVisible();
        assert.equal((await context.request.get(galleryEndpoint + slot)).status(), 404);
      }
      console.log("Gallery UI passed: " + device);
    } finally {
      await browser.close();
    }
  }

  const request = randomUUID();
  const retry = await Promise.all([invoke(owner, "PUT", normalized, request), invoke(owner, "PUT", normalized, request)]);
  assert.deepEqual(retry.map((response) => response.status), [204, 204]);
  assert.equal((await invoke(owner, "GET")).status, 200);
  assert.equal((await invoke(viewer, "GET")).status, 404);
  assert.equal((await invoke(owner, "GET", undefined, undefined, 2)).status, 200);
  assert.equal((await invoke(viewer, "GET", undefined, undefined, 2)).status, 404);
  assert.equal((await invoke(viewer, "DELETE", undefined, undefined, 2)).status, 204);
  assert.equal((await invoke(owner, "GET", undefined, undefined, 2)).status, 200);
  assert.equal((await invoke(owner, "PUT", normalized, request, 3)).status, 409);
  const galleryRequest = randomUUID();
  const galleryRetry = await Promise.all([
    invoke(owner, "PUT", normalized, galleryRequest, 3), invoke(owner, "PUT", normalized, galleryRequest, 3),
  ]);
  assert.deepEqual(galleryRetry.map((response) => response.status), [204, 204]);
  const { data: object } = await admin.rpc("sportmap_avatar_current", { actor: owner.actor.uuid });
  const { data: galleryObject } = await admin.rpc("sportmap_avatar_current", { actor: owner.actor.uuid, media_slot: 3 });
  assert.equal(typeof object, "string");
  assert.equal(typeof galleryObject, "string");
  assert.notEqual(object, galleryObject);
  const read = await viewer.client.storage.from("sportmap-avatars").download(object + ".png");
  const galleryRead = await viewer.client.storage.from("sportmap-avatars").download(galleryObject + ".png");
  const write = await viewer.client.storage.from("sportmap-avatars").upload("bypass.png", normalized, { contentType: "image/png" });
  assert.ok(read.error && galleryRead.error && write.error, "Storage must refuse direct user reads and writes");
  assert.ok(!(await fetch(supabaseUrl + "/storage/v1/object/public/sportmap-avatars/" + object + ".png")).ok);
  assert.ok((await viewer.client.rpc("sportmap_avatar_current", { actor: owner.actor.uuid })).error);
  assert.ok((await viewer.client.rpc("sportmap_avatar_current", { actor: owner.actor.uuid, media_slot: 3 })).error);
  const moderator = await actor();
  await verifyGameCover({ root, config, db, admin, host: viewer, member: owner, moderator, avatar: normalized });
  await verifySportGroups({ config, db, host: await actor(), member: await actor(), opponent: await actor(), moderator });
  await verifyPilotJourneys({ config, db, host: await actor(), searcher: await actor(), shared: await actor() });
  await verifyFinderAvatar({ root, config, db, owner, viewer, peers: [moderator, await actor()], outsider: await actor(), png: normalized });
  assert.ok(!(await admin.auth.admin.deleteUser(owner.actor.uuid)).error, "Could not remove the synthetic owner");
  assert.ok(!(await invoke(owner, "GET")).ok);
  assert.ok(!(await invoke(owner, "GET", undefined, undefined, 3)).ok);
  // Advance only the test fixture rows, inside this dedicated database.
  await db.unsafe("update sportmap.avatar_uploads set created_at=now()-interval '21 minutes', retired_at=case when state='retired' then now()-interval '11 minutes' end");
  assert.equal((await fetch(functionUrl, { method: "POST", headers: { apikey: config.publishableKey } })).status, 401);
  const [{ pending }] = await db.unsafe("select count(*)::int as pending from sportmap.avatar_uploads");
  assert.ok(pending > 0);
  assert.equal(await runCleanup(["--apply"]), 1);
  assert.equal(await runCleanup(["--local"]), 0);
  assert.equal(await runCleanup(["--local", "--apply"], "0".repeat(64)), 1);
  assert.equal((await db.unsafe("select count(*)::int as pending from sportmap.avatar_uploads"))[0].pending, pending);
  for (let i = 0; i < 2; i++) {
    assert.equal(await runCleanup(["--local", "--apply"]), 0);
  }
  const objects = await admin.storage.from("sportmap-avatars").list();
  assert.ok(!objects.error);
  assert.equal(objects.data.length, 0);
  const [{ remaining }] = await db.unsafe("select count(*)::int as remaining from sportmap.avatar_uploads");
  assert.equal(remaining, 0);
  console.log("Media Auth, Storage RLS, concurrent retry and cleanup runner passed");
} finally {
  for (const identity of clients) await admin.auth.admin.deleteUser(identity.actor.uuid);
  if (web && web.exitCode === null && web.signalCode === null) {
    const exited = once(web, "exit");
    web.kill();
    await exited;
  }
  await db.end();
}
