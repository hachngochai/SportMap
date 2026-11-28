import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium, devices, expect, webkit } from "@playwright/test";
import { browserState } from "./lib.mjs";
import { mediaLoadEnabled, probeMediaReads } from "./media-load-local.mjs";
import { checkSignedMediaReads } from "./media-smoke.mjs";

export async function verifyGameCover({ root, config, db, admin, host, member, moderator, avatar }) {
  const gameId = "cover-" + randomUUID();
  const gamePath = "/games/" + gameId;
  const endpoint = "/api/games/" + gameId + "/cover";
  const origin = config.origin;
  const dir = new URL(".local/qa/cover/", root);
  const moderationDir = new URL(".local/qa/cover-moderation/", root);
  await mkdir(dir, { recursive: true });
  await mkdir(moderationDir, { recursive: true });
  await db`
    insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
    values (${gameId},'badminton','sample-thao-dien','Kèo thử ảnh bìa','Cover fixture',now()+interval '2 hours',4,'all',0,'open',${host.actor.uuid})
  `;
  const guest = await fetch(origin + endpoint);
  assert.equal(guest.status, 401);
  const hostState = await browserState({ config }, host);
  const memberState = await browserState({ config }, member);
  const authHeader = { Origin: origin, "Content-Type": "image/png", "X-Avatar-Request": randomUUID() };
  const consent = { ...authHeader, "X-Cover-Consent": "true" };
  const browser = await chromium.launch();
  let cover;
  try {
    const context = await browser.newContext({ ...devices["Pixel 7"], baseURL: origin, storageState: hostState });
    assert.equal((await context.request.put(endpoint, { data: avatar, headers: authHeader })).status(), 400);
    assert.equal((await context.request.put(endpoint, { data: avatar, headers: consent })).status(), 422);
    assert.equal((await context.request.put(endpoint, { data: avatar, headers: { ...consent, Origin: "https://outside.test" } })).status(), 403);
    const page = await context.newPage();
    await page.goto(gamePath + "?created=1");
    await page.getByRole("link", { name: "Quản lý ảnh bìa" }).click();
    const panel = page.getByRole("region", { name: "Ảnh bìa kèo" });
    const png = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 800;
      canvas.height = 400;
      const context = canvas.getContext("2d");
      context.fillStyle = "#14532d";
      context.fillRect(0, 0, 800, 400);
      context.strokeStyle = "#fff";
      context.lineWidth = 7;
      context.strokeRect(120, 45, 560, 310);
      context.strokeRect(400, 45, 1, 310);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    await panel.locator('input[type="file"]').setInputFiles({ name: "court.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
    await expect(panel.getByRole("img", { name: "Ảnh xem trước" })).toBeVisible();
    const save = panel.getByRole("button", { name: "Lưu ảnh" });
    await expect(save).toBeDisabled();
    await panel.getByRole("checkbox").check();
    await save.click();
    await expect(panel.getByText("Đã lưu ảnh bìa.")).toBeVisible();
    const result = await context.request.get(endpoint);
    assert.equal(result.status(), 200);
    assert.match(result.headers()["cache-control"], /no-cache.*must-revalidate/);
    cover = await result.body();
    assert.equal(cover.readUInt32BE(16), 512);
    assert.equal(cover.readUInt32BE(20), 288);
    await expect(panel.getByRole("button", { name: "Gỡ ảnh" })).toBeVisible();
    await panel.screenshot({ path: fileURLToPath(new URL("chromium.png", dir)) });
    await panel.getByRole("button", { name: "Gỡ ảnh" }).click();
    await expect(panel.getByText("Đã gỡ ảnh bìa.")).toBeVisible();
    assert.equal((await context.request.get(endpoint)).status(), 404);
    assert.equal((await context.request.put(endpoint, { data: cover, headers: consent })).status(), 204);
  } finally {
    await browser.close();
  }

  const { data: object } = await admin.rpc("sportmap_cover_current", { actor: host.actor.uuid, target_game: gameId });
  assert.equal(typeof object, "string");
  assert.ok((await member.client.storage.from("sportmap-avatars").download(object + ".png")).error);
  assert.ok((await member.client.rpc("sportmap_cover_current", { actor: host.actor.uuid, target_game: gameId })).error);
  const mobile = await webkit.launch();
  try {
    const context = await mobile.newContext({ ...devices["iPhone 13"], baseURL: origin, storageState: memberState });
    assert.equal((await context.request.get(endpoint)).status(), 404);
    assert.equal((await context.request.get(gamePath + "/cover")).status(), 404);
    assert.equal((await context.request.put(endpoint, { data: cover, headers: consent })).status(), 404);
    await db`insert into sportmap.participations(game_id,player_id,status) values (${gameId},${member.actor.uuid},'confirmed')`;
    await db`
      insert into sportmap.player_profiles(user_id,city_id)
      values (${host.actor.uuid},'ho-chi-minh-city'),(${member.actor.uuid},'ho-chi-minh-city') on conflict do nothing
    `;
    const access = await member.client.rpc("sportmap_game_cover_access", { target_game: gameId });
    assert.equal(access.data?.visible, true, access.error?.message);
    assert.equal((await context.request.get(endpoint)).status(), 200);
    const moderatorState = await browserState({ config }, moderator);
    await checkSignedMediaReads({
      origin, gameId, gallerySlot: 2,
      sessions: [[host, hostState], [member, memberState], [moderator, moderatorState]]
        .map(([identity, state]) => ({ state, email: identity.actor.email })),
    });
    console.log("Signed media read smoke passed with prepared local sessions");
    const publicationPath = `${origin}/api/games/${gameId}/public-cover/${access.data.report_key}`;
    const reviewPath = "/api/moderation/cover-review/" + access.data.report_key;
    const hostPublication = await mobile.newContext({ baseURL: origin, storageState: hostState });
    const publication = await hostPublication.newPage();
    await publication.goto(gamePath + "/cover");
    await publication.getByLabel("Tôi có quyền cho phép công khai phiên bản ảnh này.").check();
    await publication.getByRole("button", { name: "Gửi duyệt công khai" }).click();
    await expect(publication.getByText("Đang chờ duyệt", { exact: true })).toBeVisible();
    assert.equal((await fetch(publicationPath)).status, 404);
    assert.equal((await context.request.get(reviewPath)).status(), 404);
    await db`insert into sportmap.moderators(user_id,country_code) values (${moderator.actor.uuid},'VN')`;
    const reviewer = await mobile.newContext({ baseURL: origin, storageState: moderatorState });
    const reviewPage = await reviewer.newPage();
    await reviewPage.goto("/moderation");
    await expect(reviewPage.getByRole("img", { name: "Ảnh bìa kèo" })).toBeVisible();
    await reviewPage.getByRole("button", { name: "Duyệt công khai", exact: true }).click();
    await expect(reviewPage.getByText("Không có ảnh bìa đang chờ duyệt.")).toBeVisible();
    const published = await fetch(publicationPath);
    assert.equal(published.status, 200);
    assert.match(published.headers.get("cache-control"), /no-cache.*must-revalidate/);
    assert.deepEqual(Buffer.from(await published.arrayBuffer()), cover);
    await probeMediaReads("public-cover", context.request, publicationPath);
    const openGraph = await (await fetch(origin + gamePath, { headers: { "User-Agent": "facebookexternalhit/1.1" } })).text();
    assert.ok(openGraph.includes(publicationPath), "Open Graph must use the approved public version");
    await publication.reload();
    await publication.getByRole("button", { name: "Rút quyền công khai" }).click();
    await expect(publication.getByText("Riêng tư", { exact: true })).toBeVisible();
    assert.equal((await fetch(publicationPath)).status, 404);
    await db`delete from sportmap.moderators where user_id=${moderator.actor.uuid} and country_code='VN'`;
    await reviewer.close();
    await hostPublication.close();
    console.log("Public cover review, guest read, Open Graph and revocation passed");
    const page = await context.newPage();
    await page.goto(gamePath);
    const visual = page.getByRole("img", { name: "Ảnh bìa kèo" });
    await expect(visual).toBeVisible();
    await probeMediaReads("confirmed-cover", context.request, endpoint);
    await visual.screenshot({ path: fileURLToPath(new URL("webkit.png", dir)) });
    assert.equal((await context.request.delete(endpoint, { headers: { Origin: origin } })).status(), 204);
    assert.equal((await context.request.get(endpoint)).status(), 200);
    const markup = await (await fetch(origin + gamePath)).text();
    assert.match(markup, /share-game\.png/);
    assert.ok(!markup.includes(endpoint), "Guest HTML must omit the private cover URL");
    await db`
      insert into sportmap.player_invites(sender_id,recipient_id,sport_id,status)
      values (${member.actor.uuid},${host.actor.uuid},'badminton','blocked')
    `;
    assert.equal((await context.request.get(endpoint)).status(), 404);
    await page.reload();
    await expect(visual).toHaveCount(0);
    await db`delete from sportmap.player_invites where sender_id=${member.actor.uuid} and recipient_id=${host.actor.uuid}`;
    assert.equal((await context.request.get(endpoint)).status(), 200);

    await page.reload();
    await page.getByText("Báo cáo ảnh bìa", { exact: true }).click();
    const form = page.getByRole("group").filter({ hasText: "Báo cáo ảnh bìa" });
    await form.getByLabel("Lý do báo cáo").selectOption("image_rights");
    await form.getByRole("button", { name: "Gửi báo cáo" }).click();
    await expect(form.getByText("Đã ghi nhận báo cáo để kiểm tra.")).toBeVisible();
    const [{ id: reportId }] = await db`
      select id::text from sportmap.safety_reports where target_kind='game_cover' and target_id=${access.data.report_key}
    `;
    const evidence = "/api/moderation/covers/" + reportId;
    assert.equal((await fetch(origin + evidence)).status, 401);
    assert.equal((await context.request.get(evidence)).status(), 404);
    const moderation = await mobile.newContext({ ...devices["iPhone 13"], baseURL: origin, storageState: moderatorState });
    assert.equal((await moderation.request.get(evidence)).status(), 404);
    await db`insert into sportmap.moderators(user_id,country_code) values (${moderator.actor.uuid},'VN')`;
    const reportRead = await moderation.request.get(evidence);
    assert.equal(reportRead.status(), 200);
    assert.match(reportRead.headers()["cache-control"], /no-cache.*must-revalidate/);
    assert.deepEqual(await reportRead.body(), cover);
    const moderationPage = await moderation.newPage();
    await moderationPage.goto("/moderation");
    const reportedImage = moderationPage.getByRole("img", { name: "Ảnh bìa kèo" });
    await expect(reportedImage).toBeVisible();
    await moderationPage.locator("li").filter({ has: reportedImage }).screenshot({
      path: fileURLToPath(new URL("webkit.png", moderationDir)),
    });

    const hostSession = await mobile.newContext({ baseURL: origin, storageState: hostState });
    const upload = (data = cover) => hostSession.request.put(endpoint, { data, headers: { ...consent, "X-Avatar-Request": randomUUID() } });
    assert.equal((await upload()).status(), 204);
    assert.equal((await context.request.get(endpoint + "?version=" + access.data.report_key)).status(), 404);
    assert.equal((await moderation.request.get(evidence)).status(), 404);
    await moderationPage.getByRole("button", { name: "Gỡ ảnh được báo cáo" }).click();
    await expect(moderationPage).toHaveURL(/saved=1$/);
    assert.equal((await context.request.get(endpoint)).status(), 200);

    const replacement = await member.client.rpc("sportmap_game_cover_access", { target_game: gameId });
    assert.notEqual(replacement.data.report_key, access.data.report_key);
    const report = await member.client.rpc("sportmap_report_game_cover", {
      cover_key: replacement.data.report_key, report_reason: "sensitive_image",
    });
    assert.equal(report.data, "saved");
    await moderationPage.reload();
    await moderationPage.getByRole("button", { name: "Gỡ ảnh được báo cáo" }).click();
    await expect(moderationPage.getByRole("button", { name: "Gỡ ảnh được báo cáo" })).toHaveCount(0);
    assert.equal((await context.request.get(endpoint)).status(), 404);
    if (mediaLoadEnabled) {
      const noise = await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 512;
        canvas.height = 288;
        const context = canvas.getContext("2d");
        const pixels = context.createImageData(canvas.width, canvas.height);
        // Fixed synthetic raster so runs generate comparable compressed bytes.
        let word = 12345;
        for (let i = 0; i < pixels.data.length; i++) {
          word ^= word << 13;
          word ^= word >>> 17;
          word ^= word << 5;
          pixels.data[i] = word & 255;
        }
        context.putImageData(pixels, 0, 0);
        return canvas.toDataURL("image/png").split(",")[1];
      });
      const bytes = Buffer.from(noise, "base64");
      assert.ok(bytes.length > 400 * 1024 && bytes.length <= 600 * 1024);
      const start = performance.now();
      assert.equal((await upload(bytes)).status(), 204);
      console.log(JSON.stringify({ probe: "cover-upload", input_bytes: bytes.length, duration_ms: Math.round(performance.now() - start) }));
      await probeMediaReads("large-cover", context.request, endpoint);
    } else {
      assert.equal((await upload()).status(), 204);
    }
    const cancelled = await host.client.rpc("sportmap_cancel_game", { target_game_id: gameId, reason: "other" });
    assert.equal(cancelled.data, "cancelled");
    assert.equal((await context.request.get(endpoint)).status(), 404);
  } finally {
    await mobile.close();
  }
  console.log("Game cover and moderation UI passed: consent, access, block, reporting, replacement and cancellation");
}
