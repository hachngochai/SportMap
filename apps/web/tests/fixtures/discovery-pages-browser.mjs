import {browserSessionCookies} from "./browser-session.mjs";
import {discoveryV2Vi as v2} from '../../src/i18n/discovery-v2-vi.ts';
import { chromium, devices, expect, webkit } from "@playwright/test";
import { discoveryVi } from "../../src/i18n/discovery-vi.ts";
import {aaVi} from "../../src/i18n/aa-vi.ts";

export async function checkDiscoveryPagination({ origin, cookie }) {
  for (const [engine, device] of [[chromium, "Desktop Chrome"], [chromium, "Pixel 7"], [webkit, "iPhone 13"]]) {
    await checkMobile(origin, engine, device, cookie);
  }
}

async function checkMobile(origin, engine, device, cookie) {
  const browser = await engine.launch();
  let release;
  try {
    const context = await browser.newContext({ ...devices[device], baseURL: origin });
    if(cookie) await context.addCookies(browserSessionCookies(cookie,origin));
    const page = await context.newPage();
    const gameCards = page.locator("h3").filter({hasText:/^Kèo thử phân trang /});
    const venueCards = page.locator("h3").filter({hasText:/^Sân thử phân trang /});
    const moreGames = page.getByRole("button", { name: "Tải thêm kèo" });
    const moreVenues = page.getByRole("button", { name: "Tải thêm sân" });
    await page.goto("/");
    const sport = page.locator(".sm-sport-strip").getByRole("button", { name: "Bơi", exact: true });
    await expect(sport).toBeEnabled();
    await sport.click();
    await expect(gameCards).toHaveCount(50);
    const routePattern = "**/api/discovery/games";
    const expire = (route) => route.request().postDataJSON()?.cursor
      ? route.fulfill({ status: 400, json: { error: "invalid_cursor" } })
      : route.continue();
    await page.route(routePattern, expire);
    await moreGames.click();
    await expect(page.getByText(discoveryVi.pageExpired, { exact: true })).toBeVisible();
    await expect(gameCards).toHaveCount(50);
    await page.unroute(routePattern, expire);
    await page.getByRole("button", { name: discoveryVi.restartResults, exact: true }).click();
    await moreGames.click();
    await expect(gameCards).toHaveCount(57);
    await expect(moreGames).toHaveCount(0);
    if(cookie && device !== "Desktop Chrome") {
      await gameCards.last().scrollIntoViewIfNeeded();
      const y=await page.evaluate(()=>window.scrollY);
      const nav=page.getByRole('navigation',{name:'Điều hướng chính',exact:true});
      await nav.getByRole('link',{name:'Bạn chơi',exact:true}).click();
      await expect(page.getByRole('heading',{name:'Tìm bạn chơi',exact:true})).toBeVisible();
      await nav.getByRole('link',{name:'Khám phá',exact:true}).click();
      await expect(gameCards).toHaveCount(57);
      await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThan(y-8);
      expect(await page.evaluate(()=>window.scrollY)).toBeLessThan(y+8);
    }
    await gameCards.last().locator("..").locator("h3 a").click();
    await page.getByRole("link", { name: "Quay lại · Khám phá", exact: true }).click();
    await expect(gameCards).toHaveCount(57);
    await expect(sport).toHaveAttribute("aria-pressed","true");

    await page.getByRole("button", { name: "Sân chơi", exact: true }).click();
    await expect(moreVenues).toBeVisible();
    expect(await venueCards.count()).toBeGreaterThanOrEqual(49);
    await moreVenues.click();
    await expect(venueCards).toHaveCount(57);
    await expect(moreVenues).toHaveCount(0);
    const lastVenue = venueCards.last().locator("..");
    await page.evaluate(()=>{window.__lastClick=null;document.addEventListener('click',event=>{window.__lastClick={tag:event.target.tagName,text:event.target.textContent?.slice(0,90)};},{capture:true,once:true});});
    const exactRequest = page.waitForRequest(request => request.url().endsWith("/api/discovery/games") && !!request.postDataJSON()?.venueId,{timeout:10000});
    await lastVenue.getByRole("button", { name: discoveryVi.gamesAtVenue, exact: true }).click();
    let exactBody;
    try{exactBody=(await exactRequest).postDataJSON();}catch(error){console.log('Exact venue diagnostics',device,await page.evaluate(()=>({click:window.__lastClick,y:scrollY,selection:document.querySelector('[aria-pressed="true"]')?.textContent})),{games:await gameCards.count(),venues:await venueCards.count()});throw error;}
    expect(exactBody.venueId).toMatch(/^qa-page-court-/);
    expect(exactBody.cursor).toBeUndefined();
    await expect(gameCards).toHaveCount(1);
    await page.getByRole("button", { name: discoveryVi.filterVenueClear, exact: true }).click();
    await expect(gameCards).toHaveCount(50);

    await page.getByRole("button", { name: "Kèo chơi", exact: true }).click();
    await sport.selectOption("badminton");
    await expect(gameCards).toHaveCount(0);
    await sport.selectOption("swimming");
    await expect(gameCards).toHaveCount(50);
    let markStarted;
    let markSettled;
    const started = new Promise((resolve) => { markStarted = resolve; });
    const settled = new Promise((resolve) => { markSettled = resolve; });
    const hold = new Promise((resolve) => { release = resolve; });
    await page.route(routePattern, async (route) => {
      if (!route.request().postDataJSON()?.cursor) return route.continue();
      const response = await route.fetch();
      markStarted();
      await hold;
      await route.fulfill({ response }).catch(() => {});
      markSettled();
    });
    await moreGames.click();
    await started;
    await Promise.all([
      page.waitForResponse((response) => response.url().endsWith("/api/discovery/games")
        && response.request().postDataJSON()?.sportId === "tennis" && response.ok()),
      sport.selectOption("tennis"),
    ]);
    await expect(gameCards).toHaveCount(0);
    release();
    await settled;
    await expect(page.getByRole("heading", { name: "Kèo còn chỗ" })).toBeVisible();
    await expect(gameCards).toHaveCount(0);
    await page.unroute(routePattern);
    for (const status of [429,503]) {
      await page.route(routePattern, route=>route.fulfill({status}), {times:1});
      await sport.selectOption(status===429?"swimming":"tennis");
      await expect(page.getByRole("alert").filter({hasText:"Chưa tải được"})).toBeVisible();
      await page.getByRole("button",{name:"Thử lại",exact:true}).click();
      await expect(gameCards).toHaveCount(status===429?50:0);
    }
    await sport.selectOption("swimming");
    await expect(gameCards).toHaveCount(50);
    let startOld, finishOld;
    const oldStarted=new Promise(resolve=>{startOld=resolve;});
    const oldFinished=new Promise(resolve=>{finishOld=resolve;});
    const holdOld=new Promise(resolve=>{release=resolve;});
    await page.route(routePattern,async route=> {
      if(route.request().postDataJSON()?.hours!==24) return route.continue();
      const response=await route.fetch(); const body=await response.json();
      startOld(); await holdOld;
      await route.fulfill({json:{...body,results:body.results.slice(0,1)}}).catch(()=>{});
      finishOld();
    });
    const chooseTime=async value=>{await page.locator(".discovery-toolbar").getByRole("button",{name:new RegExp("^"+v2.time)}).click();await page.getByRole("dialog").getByRole("combobox").selectOption(value);};
    await chooseTime("24"); await oldStarted;
    await chooseTime("48"); await expect(gameCards).toHaveCount(50);
    release(); await oldFinished;
    await expect(gameCards).toHaveCount(50);
    console.log("Discovery pagination browser passed: " + device + ", both collections, expired cursor and stale page abort");
  } finally {
    release?.();
    await browser.close();
  }
}
