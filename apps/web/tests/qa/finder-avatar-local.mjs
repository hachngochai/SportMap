import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium, devices, expect, webkit } from "@playwright/test";
import { browserState } from "./lib.mjs";
import { probeMediaReads } from "./media-load-local.mjs";

export async function verifyFinderAvatar({ root, config, db, owner, viewer, peers, outsider, png }) {
  const dir = new URL(".local/qa/finder-avatar/", root);
  await mkdir(dir, { recursive: true });
  for (const [index, identity] of [owner, viewer, ...peers].entries()) {
    const id = identity.actor.uuid;
    const alias = index === 0 ? "Hồ sơ thử ảnh đại diện" : "Bạn chơi thử " + index;
    await db`
      insert into sportmap.player_profiles(user_id,city_id,visible,disclose_profile,play_cell,display_name)
      values (${id},'ho-chi-minh-city',true,true,'v1:14335:4789',${alias})
      on conflict (user_id) do update set visible=true,disclose_profile=true,
        play_cell='v1:14335:4789',display_name=excluded.display_name
    `;
    await db`insert into sportmap.player_sports(user_id,sport_id) values (${id},'badminton') on conflict do nothing`;
  }
  const [{ id: profile }] = await db`select id from sportmap.player_profiles where user_id=${owner.actor.uuid}`;
  const endpoint = "/api/players/avatar/" + profile + "/badminton";
  const [ownerBrowser, viewerBrowser] = await Promise.all([chromium.launch(), webkit.launch()]);
  try {
    const ownerContext = await ownerBrowser.newContext({
      ...devices["Pixel 7"], baseURL: config.origin, storageState: await browserState({ config }, owner),
    });
    const viewerContext = await viewerBrowser.newContext({
      ...devices["iPhone 13"], baseURL: config.origin, storageState: await browserState({ config }, viewer),
    });
    const outsiderContext = await viewerBrowser.newContext({
      baseURL: config.origin, storageState: await browserState({ config }, outsider),
    });
    const viewerPage = await viewerContext.newPage();
    await viewerPage.goto("/players?sport=badminton");
    const scan = viewerPage.getByRole("button", { name: "Tìm bạn trong khu vực", exact: true });
    const card = viewerPage.locator("li").filter({ has: viewerPage.getByRole("heading", { name: "Hồ sơ thử ảnh đại diện" }) });
    await scan.click();
    await expect(card).toBeVisible();
    await expect(card.locator("img")).toHaveCount(0);
    assert.equal((await viewerContext.request.get(endpoint)).status(), 404);

    const ownerPage = await ownerContext.newPage();
    await ownerPage.goto("/players/profile");
    const sharing = ownerPage.getByRole("region", { name: "Ảnh đại diện", exact: true });
    await sharing.getByRole("button", { name: "Cho phép xem ảnh này trong Tìm bạn" }).click();
    await expect(sharing.getByRole("button", { name: "Tắt chia sẻ ảnh" })).toBeVisible();
    await sharing.screenshot({ path: fileURLToPath(new URL("chromium.png", dir)) });
    await scan.click();
    await expect(card.locator("img")).toBeVisible();
    await expect.poll(() => card.locator("img").evaluate((image) => image.complete && image.naturalWidth === 256)).toBe(true);
    await card.screenshot({ path: fileURLToPath(new URL("webkit.png", dir)) });
    const read = await viewerContext.request.get(endpoint);
    assert.equal(read.status(), 200);
    assert.match(read.headers()["cache-control"], /no-cache.*must-revalidate/);
    assert.deepEqual(await read.body(), png);
    await probeMediaReads("finder-avatar", viewerContext.request, endpoint);
    assert.equal((await outsiderContext.request.get(endpoint)).status(), 404);
    assert.equal((await fetch(config.origin + endpoint)).status, 401);
    assert.ok((await viewer.client.rpc("sportmap_avatar_finder_current", {
      actor: viewer.actor.uuid, target_profile: profile, target_sport: "badminton",
    })).error);

    await db`
      update sportmap.player_discovery_grants set expires_at=clock_timestamp()-interval '1 second'
      where viewer_id=${viewer.actor.uuid}
    `;
    assert.equal((await viewerContext.request.get(endpoint)).status(), 404);
    await scan.click();
    await expect(card.locator("img")).toBeVisible();
    await sharing.getByRole("button", { name: "Tắt chia sẻ ảnh" }).click();
    await expect(sharing.getByRole("button", { name: "Cho phép xem ảnh này trong Tìm bạn" })).toBeVisible();
    assert.equal((await viewerContext.request.get(endpoint)).status(), 404);
    assert.equal((await ownerContext.request.get("/api/profile/avatar")).status(), 200);
  } finally {
    await Promise.all([ownerBrowser.close(), viewerBrowser.close()]);
  }
  console.log("Finder avatar UI passed: per-image consent, matching grant, expiry and revocation");
}
