import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium, devices, expect, webkit } from "@playwright/test";
import { combineChunks, createChunks, stringFromBase64URL, stringToBase64URL } from "@supabase/ssr";
import { createV6LocalFixture, localBuildId } from "./v6-local-runtime.mjs";

const fixture = await createV6LocalFixture();
const engine = process.env.SPORTMAP_V6_BROWSER ?? "chromium";
assert.ok(["chromium", "webkit"].includes(engine));
const browser = await (engine === "webkit" ? webkit : chromium).launch();
const device = engine === "webkit" ? devices["iPhone 13"] : { viewport: { width: 1440, height: 960 } };
const context = await browser.newContext({ ...device, baseURL: fixture.origin });
const page = await context.newPage();
const actor = fixture.accounts.legacy;
const target = fixture.accounts.other;
const name = "Bạn thử hồ sơ gần đây " + fixture.tag;
const privateNote = "Dữ liệu riêng của fixture";
const timeout = { timeout: 15_000 };
const errors = [];
const samples = [];
const cases = [];
const output = resolve(process.env.SPORTMAP_V6_EVIDENCE_DIR ?? ".local/qa/v6/evidence");
const authCookie = "sportmap-auth";

async function readAuthSession(cookies) {
  const values = new Map(cookies.map(cookie => [cookie.name, cookie.value]));
  const storage = await combineChunks(authCookie, name => values.get(name) ?? null);
  assert.ok(storage?.startsWith("base64-"), "The isolated login wrote an SSR session");
  return JSON.parse(stringFromBase64URL(storage.slice("base64-".length)));
}

async function saveProfile(id, mode, nickname, notes) {
  await fixture.db.begin(async tx => {
    await tx.unsafe("select set_config('request.jwt.claim.sub',$1,true)", [id]);
    const [saved] = await tx.unsafe("select public.sportmap_save_discovery_profile_v5(" +
      "'ho-chi-minh-city',$1,'weekend','practice',array['badminton'],$2,$3,'','{}'," +
      "$4,'{}','{}',null) status", [mode, notes, nickname, "v1:14335:4789"]);
    assert.equal(saved.status, "saved");
  });
}

try {
  await saveProfile(actor.id, "area", "Người xem hồ sơ", "");
  await saveProfile(target.id, "profile", name, privateNote);
  const [targetRow] = await fixture.db.unsafe("select id from sportmap.player_profiles where user_id=$1", [target.id]);
  const path = "/players/" + targetRow.id;
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => {
    if (response.url().startsWith(fixture.origin) && response.status() >= 500) {
      errors.push(String(response.status()) + " " + new URL(response.url()).pathname);
    }
  });

  await page.goto("/login?next=%2F");
  await page.locator('main input[name="email"]').fill(actor.email);
  await page.locator('main input[name="password"]').fill(actor.password);
  await page.locator('main button[type="submit"]').click();
  await expect(page).toHaveURL(url => url.pathname === "/", timeout);

  const recommendation = page.getByRole("region", { name: "Bạn chơi cùng môn" }).getByRole("link", { name, exact: true });
  for (let round = 0; round < 4; round++) {
    await expect(recommendation).toBeVisible(timeout);
    const started = performance.now();
    await recommendation.click();
    await expect(page).toHaveURL(url => url.pathname === path, timeout);
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible(timeout);
    samples.push(Math.round(performance.now() - started));
    await expect(page.getByRole("button", { name: "Nhắn tin", exact: true })).toBeEnabled(timeout);
    await expect(page.getByText(privateNote)).toHaveCount(0);
    if (round === 0 && process.env.SPORTMAP_V6_CAPTURE_PROFILE === "1") {
      await mkdir(output, { recursive: true });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: join(output, engine + "-nearby-profile.png"), scale: "css", animations: "disabled" });
    }
    await page.goBack();
    await expect(page).toHaveURL(url => url.pathname === "/", timeout);
  }

  cases.push("explore-suggestion-open-four-times", "contact-available", "back-to-explore");

  const direct = await page.goto(path);
  assert.equal(direct.status(), 200);
  assert.match(direct.headers()["cache-control"], /private.*no-store/);
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible(timeout);
  cases.push("signed-direct-link");

  const refreshContext = await browser.newContext({ ...device, baseURL: fixture.origin });
  try {
    const cookies = await context.cookies();
    const options = cookies.find(cookie => cookie.name === authCookie || cookie.name.startsWith(authCookie + "."));
    assert.ok(options?.httpOnly);
    const session = await readAuthSession(cookies);
    const expiry = Math.floor(Date.now() / 1000);
    const encoded = "base64-" + stringToBase64URL(JSON.stringify({ ...session, expires_at: expiry }));
    await refreshContext.addCookies(createChunks(authCookie, encoded).map(chunk => ({ ...options, ...chunk })));
    const refreshed = await refreshContext.request.get(path);
    assert.equal(refreshed.status(), 200);
    assert.ok((await refreshed.text()).includes(name), "The refreshed session can open its permitted profile");
    const renewed = await readAuthSession(await refreshContext.cookies());
    assert.ok(renewed.expires_at > expiry + 60, "The profile request persisted the refreshed session");
    cases.push("profile-request-refreshes-auth-cookie");
  } finally { await refreshContext.close(); }

  await fixture.db.unsafe("insert into sportmap.player_invites(sender_id,recipient_id,sport_id,status) values($1,$2,'badminton','blocked')", [target.id, actor.id]);
  await page.reload();
  await expect(page.getByText("Không mở được trang này", { exact: true })).toBeVisible(timeout);
  await expect(page.getByRole("heading", { name, exact: true })).toHaveCount(0);
  await fixture.db.unsafe("delete from sportmap.player_invites where sender_id=$1 and recipient_id=$2", [target.id, actor.id]);
  cases.push("block-rechecked-on-reload");

  await fixture.db.unsafe("update sportmap.player_profiles set visible=false where user_id=$1", [target.id]);
  await page.reload();
  await expect(page.getByText("Không mở được trang này", { exact: true })).toBeVisible(timeout);
  await expect(page.getByRole("heading", { name, exact: true })).toHaveCount(0);

  cases.push("visibility-rechecked-on-reload");

  await fixture.db.unsafe("update sportmap.player_profiles set visible=true where user_id=$1", [target.id]);
  await fixture.db.unsafe("insert into sportmap.account_restrictions(user_id,reason) values($1,'Fixture')", [actor.id]);
  await page.reload();
  await expect(page).toHaveURL(url => url.pathname === "/account/restricted", timeout);
  await expect(page.getByRole("heading", { name, exact: true })).toHaveCount(0);
  cases.push("restricted-account-gets-access-screen");

  await fixture.db.unsafe("delete from sportmap.account_restrictions where user_id=$1", [actor.id]);
  await fixture.db.unsafe("update auth.sessions set not_after=now()-interval '1 minute' where user_id=$1", [actor.id]);
  await page.goto(path);
  await expect(page).toHaveURL(url => url.pathname === "/login" && url.searchParams.get("next") === path
    && url.searchParams.get("reauth") === "1", timeout);
  await expect(page.getByRole("heading", { name, exact: true })).toHaveCount(0);
  await page.locator('main input[name="email"]').fill(actor.email);
  await page.locator('main input[name="password"]').fill(actor.password);
  await page.locator('main button[type="submit"]').click();
  await expect(page).toHaveURL(url => url.pathname === path, timeout);
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible(timeout);
  cases.push("expired-session-signs-in-and-returns");

  const guest = await browser.newContext({ ...device, baseURL: fixture.origin });
  try {
    if (fixture.fixtureName === "workerd") {
      const edge = await guest.request.get(path, { maxRedirects: 0 });
      assert.equal(edge.status(), 307);
      assert.equal(new URL(edge.headers().location, fixture.origin).searchParams.get("next"), path);
      assert.match(edge.headers()["cache-control"], /private.*no-store/);
      cases.push("guest-edge-redirect");
    }
    const deep = await guest.newPage();
    await deep.goto(path);
    await expect(deep).toHaveURL(url => url.pathname === "/login" && url.searchParams.get("next") === path, timeout);
    await expect(deep.getByRole("heading", { name, exact: true })).toHaveCount(0);
  } finally { await guest.close(); }
  cases.push("guest-returns-to-original-destination");

  assert.deepEqual(errors, []);
  const evidence = {
    source: fixture.version, build: await localBuildId(fixture.origin), runtime: fixture.fixtureName,
    browser: engine, browserVersion: browser.version(), visibleAfterClickMs: samples,
    cases,
  };
  await mkdir(output, { recursive: true });
  await writeFile(join(output, engine + "-nearby-profile.json"), JSON.stringify(evidence, null, 2) + "\n");
  console.log(JSON.stringify(evidence));
} finally {
  try {
    await browser.close();
    await fixture.db.unsafe("update sportmap.player_profiles set visible=false where user_id=$1", [target.id]);
  } finally { await fixture.close(); }
}
