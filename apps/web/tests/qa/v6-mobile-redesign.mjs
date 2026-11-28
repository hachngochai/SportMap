import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium, devices, expect, webkit } from "@playwright/test";
import { createV6LocalFixture, localBuildId } from "./v6-local-runtime.mjs";

const engine = process.env.SPORTMAP_V6_BROWSER ?? "chromium";
assert.ok(engine === "chromium" || engine === "webkit");
const fixture = await createV6LocalFixture();
const browser = await (engine === "webkit" ? webkit : chromium).launch();
const mobile = engine === "webkit";
const context = await browser.newContext({
  ...(mobile ? devices["iPhone 13"] : { viewport: { width: 1440, height: 960 } }),
  baseURL: fixture.origin, timezoneId: "Asia/Ho_Chi_Minh",
});
const page = await context.newPage();
const output = resolve(process.env.SPORTMAP_V6_EVIDENCE_DIR ?? ".local/qa/redesign");
const timeout = { timeout: 15_000 };
const pages = [
  ["/players", "nav a[data-section=players]"],
  ["/my-games", "nav a[data-section=activity]"],
  ["/notifications", "nav a[data-section=inbox]"],
  ["/account", "header a.account-identity"],
  ["/", "nav a[data-section=explore]"],
];
const rsc = [];
const live = [];
const failures = [];
const pathname = url => new URL(url).pathname;
const pino = page.getByRole("button", {name:"Trợ lý Pino", exact:true});

page.on("request",request => {
  if (!request.url().startsWith(fixture.origin)) return;
  const path = pathname(request.url());
  if (request.method() === "GET" && request.headers().rsc === "1") rsc.push(path);
  if (request.method() === "POST" && path === "/api/live") live.push(performance.now());
});
page.on("pageerror",error => failures.push(error.message));
page.on("response",async response => {
  if (!response.url().startsWith(fixture.origin) || response.status() < 500) return;
  failures.push(response.status()+" "+pathname(response.url()));
});

async function visit([path,selector]) {
  await page.locator(selector).click();
  await expect(page).toHaveURL(url => url.pathname === path, timeout);
}

async function checkWidth() {
  const documentWidth = await page.evaluate(() => ({
    content:document.documentElement.scrollWidth, viewport:document.documentElement.clientWidth,
  }));
  assert.ok(documentWidth.content <= documentWidth.viewport+1, JSON.stringify(documentWidth));
}

try {
  await mkdir(output,{recursive:true});
  const account = fixture.accounts.legacy;
  await page.goto("/login?next=%2F");
  await page.locator('main input[name="email"]').fill(account.email);
  await page.locator('main input[name="password"]').fill(account.password);
  await page.locator('main button[type="submit"]').click();
  await expect(page).toHaveURL(url => url.pathname === "/", timeout);
  await expect(pino).toBeVisible(timeout);

  const map = page.locator(".sm-map-fab");
  await expect(map).toHaveCount(1);
  await checkWidth();
  if (mobile) {
    const mascotBox = await pino.boundingBox();
    const mapBox = await map.boundingBox();
    assert.ok(mascotBox && mapBox && mascotBox.y+mascotBox.height < mapBox.y, "Pino sits above the map control");
    assert.ok(mascotBox.height >= 44 && mapBox.height >= 44, "Touch targets have room");
    await page.screenshot({path:join(output,"webkit-discovery.png"),animations:"disabled"});
  }
  const sports = page.locator(".sm-sport-strip");
  assert.ok(await sports.getByRole("button").count() >= 10);
  await page.getByRole("button",{name:"Bộ lọc nâng cao",exact:true}).click();
  const advanced = page.getByRole("dialog",{name:"Bộ lọc nâng cao",exact:true});
  await expect(advanced).toBeVisible(timeout);
  await expect(advanced.locator("h2")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(advanced).toHaveCount(0);

  await pino.click();
  await page.getByRole("button",{name:"Giải thích nhanh",exact:true}).click();
  await expect(page.getByText("Mở Bản đồ để điều chỉnh vùng tìm.")).toBeVisible();
  if (mobile) await page.screenshot({path:join(output,"webkit-pino.png"),animations:"disabled"});
  await page.getByRole("button",{name:"Góp ý & báo lỗi",exact:true}).click();
  const feedback = page.getByRole("dialog");
  await expect(feedback.locator('textarea[name="message"]')).toBeVisible(timeout);
  await page.keyboard.press("Escape");
  await expect(feedback).toHaveCount(0);
  await expect(pino).toBeFocused();

  await visit(pages[2]);
  const tabs = page.getByRole("tablist");
  await expect(tabs.getByRole("tab")).toHaveCount(2);
  await expect(tabs.getByRole("tab",{name:"Tin nhắn",exact:true})).toBeVisible();
  await tabs.getByRole("tab",{name:/^Thông báo/}).click();
  await expect(page.locator("#inbox-notifications")).toBeVisible();
  await checkWidth();

  await visit(pages[3]);
  await expect(page.getByRole("link",{name:"Sửa hồ sơ",exact:true})).toHaveCount(1);
  await expect(page.getByRole("switch",{name:"Cho phép tìm thấy",exact:true})).toBeVisible();
  if (mobile) await page.screenshot({path:join(output,"webkit-account.png"),animations:"disabled"});
  await page.getByRole("link",{name:"Sửa hồ sơ",exact:true}).click();
  await expect(page).toHaveURL(url => url.pathname === "/account/edit",timeout);
  const save = page.locator(".profile-save-bar button");
  const bio = page.locator('#player-profile-form textarea[name="bio"]');
  await expect(save).toBeDisabled(timeout);
  const initialBio = await bio.inputValue();
  await bio.fill("Hồ sơ thử bố cục mobile");
  await expect(save).toBeEnabled(timeout);
  await bio.fill(initialBio);
  await expect(save).toBeDisabled(timeout);
  await checkWidth();

  await page.goto("/settings");
  await page.locator('select[name="motion"]').selectOption("reduced");
  await expect(page.locator("html")).toHaveAttribute("data-motion","reduced");
  const modelMotion = await pino.locator(".sm-pino-character").evaluate(element => getComputedStyle(element).animationName);
  assert.equal(modelMotion,"none");
  await page.locator('input[name="mascot"]').check();
  await expect(pino).toHaveCount(0,timeout);
  await page.locator("header .account-trigger").click();
  await page.locator("header .sm-feedback-fallback").click();
  await expect(page.getByRole("dialog").locator("textarea")).toBeVisible(timeout);
  await page.keyboard.press("Escape");
  await page.locator('input[name="mascot"]').uncheck();
  await expect(pino).toBeVisible(timeout);

  if (mobile) {
    const original = page.viewportSize();
    await page.setViewportSize({ width:320, height:580 });
    await visit(pages[0]);
    await checkWidth();
    await visit(pages[4]);
    await checkWidth();
    await expect(page.locator(".sm-map-fab")).toBeVisible();
    await page.setViewportSize(original);
  }
  for (const target of pages) await visit(target);
  await expect(page.locator("[data-live-state=periodic], [data-live-state=connected]").first()).toBeVisible(timeout);
  rsc.length = 0;
  live.length = 0;
  const started = performance.now();
  for (let index=0; index<20; index++) await visit(pages[index % pages.length]);
  const elapsed = Math.round(performance.now()-started);
  await expect.poll(() => live.length, timeout).toBeGreaterThanOrEqual(1);
  assert.ok(elapsed <= 10_000, `20 switches took ${elapsed} ms`);
  assert.deepEqual(rsc, [], "Warm tabs reuse their RSC payloads within the client cache window");
  assert.equal(live.length,1,"Live resumes once after the navigation burst");
  assert.deepEqual(failures, []);

  const transport = process.env.SPORTMAP_V6_LIVE_TRANSPORT ?? "stream";
  const receipt = { source:fixture.version, build:await localBuildId(fixture.origin), runtime:fixture.fixtureName, transport,
    browser:engine, viewport:page.viewportSize(), tabSwitches:20, elapsedMs:elapsed, warmRsc:rsc.length, livePosts:live.length };
  await writeFile(join(output,`${engine}-${transport}-mobile-redesign.json`),JSON.stringify(receipt,null,2)+"\n");
  console.log(JSON.stringify(receipt));
} finally {
  try { await browser.close(); } finally { await fixture.close(); }
}
