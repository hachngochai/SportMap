import { test, expect } from "@playwright/test";
import {discoveryVi} from "../../src/i18n/discovery-vi.ts";
import fs from "node:fs/promises";
import path from "node:path";
import { load, actorSession, browserState, qaRoot, readJson } from "./lib.mjs";

async function contextFor(browser, index, testInfo) {
  const state = await load();
  const actor = await actorSession(state, index, { fresh: state.config.target === "local" });
  const device = testInfo.project.use;
  const context = await browser.newContext({
    baseURL: state.config.origin,
    viewport: device.viewport,
    userAgent: device.userAgent,
    isMobile: device.isMobile,
    hasTouch: device.hasTouch,
    storageState: await browserState(state, actor),
  });
  return { state, actor, context, page: await context.newPage() };
}
const actorIndex = testInfo => ["chromium-desktop", "chromium-mobile", "webkit-mobile"].indexOf(testInfo.project.name);
test("Authenticated account survives reload with private HTTPS cookie semantics", async ({ browser }, info) => {
  const fixture = await contextFor(browser, (await load()).config.target === "hosted" ? 44 + actorIndex(info) : 95 + actorIndex(info), info);
  try {
    await fixture.page.goto("/account");
    await expect(fixture.page).toHaveURL(/\/account$/);
    await expect(fixture.page.getByRole("button", { name: "Đăng xuất", exact: true })).toBeVisible();
    await fixture.page.reload();
    await expect(fixture.page).toHaveURL(/\/account$/);
    const cookies = await fixture.context.cookies(fixture.state.config.origin);
    expect(cookies.filter(c => c.name.startsWith("sportmap-auth")).length).toBeGreaterThan(0);
    expect(cookies.filter(c => c.name.startsWith("sportmap-auth")).every(c => c.httpOnly && c.sameSite === "Lax")).toBeTruthy();
    if (fixture.state.config.target === "hosted") expect(cookies.filter(c => c.name.startsWith("sportmap-auth")).every(c => c.secure)).toBeTruthy();
    expect(await fixture.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  } finally { await fixture.context.close(); }
});
test("Guest is redirected to login with a safe return path", async ({ browser }, info) => {
  const state = await load();
  const access = state.config.target === "hosted" ? await readJson(path.join(qaRoot, "hosted", "access.json")) : undefined;
  const context = await browser.newContext({ baseURL: state.config.origin, storageState: access });
  try {
    const page = await context.newPage();
    await page.goto("/players/profile");
    await expect(page).toHaveURL(/\/login\?next=%2Fplayers%2Fprofile/);
    await expect(page.getByRole("heading", { name: "Đăng nhập SportMap" })).toBeVisible();
  } finally { await context.close(); }
});
test("Discovery renders a live map, filters levels, and searches an unaccented venue name", async ({ browser }, info) => {
  const fixture = await contextFor(browser, 20 + actorIndex(info), info);
  try {
    const { page } = fixture;
    const mapErrors=[];
    page.on("pageerror",error=>mapErrors.push(error.message));
    page.on("console",message=> { if(message.type()==="error") mapErrors.push(message.text().slice(0,240)); });
    await page.goto("/");
    test.skip(!await page.evaluate(()=>!!document.createElement("canvas").getContext("webgl2")), "This local browser runtime has no WebGL2 renderer; list fallback is tested separately.");
    await expect(page.getByRole("heading", { name: "Tìm kèo quanh nơi bạn muốn chơi" })).toBeVisible();
    await page.getByRole("combobox", { name: "Trình độ", exact: true }).selectOption("intermediate");
    await page.getByRole("searchbox", { name: "Tìm sân hoặc khu vực" }).fill(fixture.state.config.target === "hosted" ? "Hoang Van Thu" : "Thao Dien");
    await page.getByRole("button", { name: "Tìm địa điểm", exact: true }).click();
    const venue = page.getByRole("button", { name: fixture.state.config.target === "hosted" ? /Sân cầu lông Hoàng Văn Thụ · 202B/ : /Sân mẫu Thảo Điền/ });
    await expect(venue).toBeVisible();
    await venue.click();
    await page.getByRole("button", { name: "Bản đồ", exact: true }).click();
    const canvas = page.locator("canvas.maplibregl-canvas");
    await expect(canvas).toBeVisible().catch(error=> { throw new Error(error.message + "\nMap diagnostics: " + JSON.stringify(mapErrors)); });
    const webgl = await canvas.evaluate(canvas => {
      const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
      return !!gl && !gl.isContextLost();
    });
    expect(webgl).toBeTruthy();
    await expect(page.getByText("Đang mở bản đồ…", { exact: true })).toBeHidden({ timeout: 25000 });
    await expect(page.getByText("Bản đồ chưa tải được. Bạn vẫn có thể chọn khu vực và xem danh sách kèo.", { exact: true })).toBeHidden();
    await canvas.screenshot({ path: path.join(qaRoot, fixture.state.config.target, "browser-artifacts", info.project.name + "-map.png") });
    if (fixture.state.config.target === "local") {
      let searches=0;
      page.on("request",request=> { if(request.url().endsWith("/api/discovery/games")) searches++; });
      await page.getByRole("button",{name:"Vùng đang xem",exact:true}).click();
      const box=await canvas.boundingBox();
      for(let i=0;i<3;i++) {
        await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
        await page.mouse.down();
        await page.mouse.move(box.x+box.width/2+35,box.y+box.height/2+15,{steps:6});
        await page.mouse.up();
      }
      await page.locator("summary").filter({hasText:"Bộ lọc và phạm vi nâng cao"}).click();
      await expect(page.getByRole("button",{name:discoveryVi.searchMap,exact:true})).toBeVisible();
      expect(searches).toBe(0);
      await page.getByRole("button",{name:discoveryVi.searchMap,exact:true}).click();
      await expect.poll(()=>searches).toBe(1);
      await page.getByRole("button",{name:"Danh sách",exact:true}).click();
      await page.getByRole("button",{name:"Bản đồ",exact:true}).click();
      expect(searches).toBe(1);
    }
    await page.getByRole("button", { name: "Danh sách", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Kèo còn chỗ" })).toBeVisible();
  } finally { await fixture.context.close(); }
});
test("Blocked tiles preserve usable discovery list and game links", async ({ browser }, info) => {
  const fixture = await contextFor(browser, 23 + actorIndex(info), info);
  try {
    await fixture.context.route("https://tiles.openfreemap.org/**", route => route.abort());
    await fixture.page.goto("/");
    await fixture.page.getByRole("button", { name: "Bản đồ", exact: true }).click();
    await expect(fixture.page.getByText(
      "Bản đồ chưa tải được. Bạn vẫn có thể chọn khu vực và xem danh sách kèo.", { exact: true }
    )).toBeVisible();
    await fixture.page.getByRole("button", { name: "Danh sách", exact: true }).click();
    await expect(fixture.page.getByRole("heading", { name: "Kèo còn chỗ" })).toBeVisible();
    const links = fixture.page.locator('a[href^="/games/"]');
    await expect(links.first()).toBeVisible();
    await links.first().click();
    await expect(fixture.page).toHaveURL(/\/games\//);
  } finally { await fixture.context.close(); }
});
test("Interest mutation preserves the selected city and sport filters", async ({ browser }, info) => {
  const fixture = await contextFor(browser, 3 + actorIndex(info), info);
  try {
    const query = "?city=" + fixture.state.manifest.catalog.city + "&sport=badminton";
    await fixture.page.goto("/intents" + query);
    const interest = fixture.page.getByRole("button", { name: "Mình muốn chơi", exact: true }).first();
    await expect(interest).toBeVisible();
    await interest.click();
    await expect(fixture.page).toHaveURL(/saved=1/);
    await expect.poll(() => new URL(fixture.page.url()).searchParams.get("sport")).toBe("badminton");
    expect(new URL(fixture.page.url()).searchParams.get("city")).toBe(fixture.state.manifest.catalog.city);
  } finally { await fixture.context.close(); }
});
test("Two independent actors see their own authenticated account and no shared storage", async ({ browser }, info) => {
  const first = await contextFor(browser, 30 + actorIndex(info), info);
  const second = await contextFor(browser, 33 + actorIndex(info), info);
  try {
    await Promise.all([first.page.goto("/account"), second.page.goto("/account")]);
    expect(first.actor.actor.uuid).not.toBe(second.actor.actor.uuid);
    const one = (await first.context.cookies()).filter(c => c.name.startsWith("sportmap-auth")).map(c => c.value).join("");
    const two = (await second.context.cookies()).filter(c => c.name.startsWith("sportmap-auth")).map(c => c.value).join("");
    expect(one).not.toBe(two);
    await expect(first.page.getByRole("button", { name: "Đăng xuất", exact: true })).toBeVisible();
    await expect(second.page.getByRole("button", { name: "Đăng xuất", exact: true })).toBeVisible();
  } finally { await Promise.all([first.context.close(), second.context.close()]); }
});
test("Logout revokes only its own browser account session", async ({ browser }, info) => {
  const fixture = await contextFor(browser, 40 + actorIndex(info), info);
  try {
    await fixture.page.goto("/account");
    await fixture.page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
    await expect(fixture.page).toHaveURL(fixture.state.config.origin + "/");
    await fixture.page.goto("/account");
    await expect(fixture.page).toHaveURL(/\/login\?next=%2Faccount/);
    await expect(fixture.page.getByRole("button", { name: "Đăng nhập", exact: true })).toBeVisible();
  } finally { await fixture.context.close(); }
});

test("A shared game link survives password recovery and password sign-in", async ({browser},info)=>{
  const state=await load();
  test.skip(state.config.target!=="local", "Hosted Gmail delivery is a separate smoke, not 100 synthetic emails.");
  test.setTimeout(90000);
  const actor=state.manifest.actors[45+actorIndex(info)];
  const prior=await readJson(path.join(qaRoot,"local","sessions",actor.logicalId+".json")).catch(()=>null);
  const eligible=Date.parse(prior?.user?.last_sign_in_at??state.manifest.t0)+67000;
  if(eligible>Date.now()) await new Promise(resolve=>setTimeout(resolve,eligible-Date.now()));
  const device = info.project.use;
  const context = await browser.newContext({ baseURL: state.config.origin, viewport: device.viewport,
    userAgent: device.userAgent, isMobile: device.isMobile, hasTouch: device.hasTouch });
  try{
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "share", { value: undefined });
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => { throw new Error("Clipboard unavailable in this test"); } } });
    });
    const page=await context.newPage();
    const game = state.manifest.games.find(row => row.kind === "catalog" && row.status === "open" && row.initialSlots > 0);
    const gamePath = "/games/" + game.id;
    const joinPath = gamePath + "/join";
    await page.goto(gamePath);
    await expect(page.getByRole("heading", { name: "QA kèo thử", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Chia sẻ kèo", exact: true }).click();
    const fallback = page.getByRole("textbox", { name: "Sao chép link", exact: true });
    const shareUrl = state.config.origin + gamePath;
    await expect(fallback).toHaveValue(shareUrl);
    await page.goto(shareUrl);
    await page.getByRole("link", { name: "Xin suất", exact: true }).click();
    await expect(page).toHaveURL(state.config.origin + "/login?next=" + encodeURIComponent(joinPath));
    await page.getByRole("link",{name:"Quên mật khẩu",exact:true}).click();
    await page.getByRole("textbox",{name:"Email",exact:true}).fill(actor.email);
    const since=Date.now();
    await page.getByRole("button",{name:"Gửi mã xác minh",exact:true}).click();
    const input=page.getByRole("textbox",{name:"Mã 6 chữ số",exact:true});
    await expect(input).toBeVisible();
    const {mailpitCode}=await import("./mailpit.mjs");
    const code=await mailpitCode(state.config,actor.email,since);
    const password="Local shared link recovery password 2026!";
    await input.fill(code==="000000"?"111111":"000000");
    await page.locator('input[name="password"]').fill(password);
    await page.locator('input[name="confirm_password"]').fill(password);
    await page.getByRole("button",{name:"Lưu mật khẩu mới",exact:true}).click();
    await expect(page.getByRole("status")).toContainText("Mã không đúng hoặc đã hết hạn.");
    await input.fill(code);
    await page.locator('input[name="password"]').fill(password);
    await page.locator('input[name="confirm_password"]').fill(password);
    await page.getByRole("button",{name:"Lưu mật khẩu mới",exact:true}).click();
    await expect(page).toHaveURL(state.config.origin+"/login?password=updated&next="+encodeURIComponent(joinPath));
    await page.getByRole("textbox",{name:"Email",exact:true}).fill(actor.email);
    await page.locator('input[name="password"]').fill(password);
    await page.getByRole("button",{name:"Đăng nhập",exact:true}).click();
    await expect(page).toHaveURL(state.config.origin + joinPath);
    await expect(page.getByRole("heading", { name: "QA kèo thử", exact: true })).toBeVisible();
    await page.goto("/account");
    await expect(page.getByText(actor.email,{exact:true})).toBeVisible();
    const cookies=(await context.cookies()).filter(c=>c.name.startsWith("sportmap-auth"));
    expect(cookies.length).toBeGreaterThan(0);
    expect(cookies.every(c=>c.httpOnly&&c.sameSite==="Lax")).toBeTruthy();
  }finally{await context.close();}
});

test("Mobile starts with a compact real list and keeps advanced controls collapsed",async({browser},info)=>{
 const fixture=await contextFor(browser,10+actorIndex(info),info);
 try{
  await fixture.page.goto("/");
  await expect(fixture.page.getByRole("button",{name:"Danh sách",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(fixture.page.locator("canvas.maplibregl-canvas")).toHaveCount(0);
  await expect(fixture.page.getByRole("combobox",{name:"Lọc theo môn",exact:true})).toBeVisible();
  await expect(fixture.page.getByRole("button",{name:"EN",exact:true})).toHaveCount(0);
  await expect(fixture.page.getByRole("navigation",{name:"Điều hướng chính",exact:true})).toBeVisible();
 }finally{await fixture.context.close();}
});

test("Create goes to its own game, preserves recruit count and offers a share link",async({browser},info)=>{
 const state=await load();
 test.skip(state.config.target!=="local"||info.project.name!=="chromium-desktop","Mutation uses one isolated actor; other projects cover responsive presentation.");
 const fixture=await contextFor(browser,90,info);
 try{
  const page=fixture.page;
  await page.goto("/games/new");
  await page.getByRole("combobox",{name:"Môn thể thao",exact:true}).selectOption("badminton");
  const requestId=await page.locator('input[name="request_id"]').inputValue();
  const fresh=await load();fresh.manifest.games.push({id:"game-"+requestId,host:fixture.actor.actor.uuid,initialSlots:2,kind:"product-ui"});
  const {saveManifest}=await import("./lib.mjs");await saveManifest(fresh);
  await page.locator('input[name="local_start"]').fill(new Date(Date.now()+15*3600000).toISOString().slice(0,16));
  await page.locator('input[name="slots"]').fill("2");
  await page.getByRole("button",{name:"Đăng kèo",exact:true}).click();
  await expect(page).toHaveURL(new RegExp("/games/game-"+requestId+"\\?created=1$"));
  await expect(page.getByRole("button",{name:"Sao chép link",exact:true})).toBeVisible();
  await expect(page.getByText("Chưa có thông tin chi phí",{exact:true})).toBeVisible();
 }finally{await fixture.context.close();}
});
