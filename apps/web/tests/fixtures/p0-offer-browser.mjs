import { chromium, webkit, devices, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { browserSessionCookies } from "./browser-session.mjs";

const evidence = fileURLToPath(new URL("../../../../.local/qa/p0/", import.meta.url));

// Link prefetch is expected with the new primary nav; it is not polling or an
// offer-expiry refresh. Count only authoritative refresh requests in this probe.
function isRefresh(request) {
  const headers=request.headers();
  return headers.rsc === "1" && headers["next-router-prefetch"] !== "1"
    && !headers["next-router-segment-prefetch"] && headers.purpose !== "prefetch";
}

export async function checkPairOnlyRefresh({ origin, cookie, db, hostId, playerId }) {
  const partner = randomUUID(), connection = randomUUID(), pair = randomUUID();
  const game = "p0-pair-" + randomUUID();
  const browser = await chromium.launch();
  try {
    await db.query("insert into auth.users(id) values($1)", [partner]);
    await db.query("insert into sportmap.player_profiles(user_id,city_id) values($1,'ho-chi-minh-city')", [partner]);
    await db.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status) values($1,$2,$3,'badminton','accepted')", [connection,hostId,partner]);
    await db.query(`insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id,game_choices)
      values($1,'badminton','sample-thao-dien','Cặp đang chờ QA','Pair QA',now()+interval '1 day',0,'all',0,'open',$2,'{"format":"doubles"}')`, [game,playerId]);
    await db.query(`insert into sportmap.game_pair_requests(id,game_id,connection_id,inviter_id,partner_id,revision,status,expires_at,queued_at)
      values($1,$2,$3,$4,$5,0,'queued',now()+interval '1 day',now())`, [pair,game,connection,hostId,partner]);
    const context = await browser.newContext({ baseURL: origin });
    await context.addCookies(browserSessionCookies(cookie,origin));
    const page = await context.newPage();
    await page.clock.install();
    let refreshes = 0;
    await page.route("**/my-games*", route => {
      if (isRefresh(route.request())) { refreshes++; return route.abort(); }
      return route.continue();
    });
    await page.goto("/my-games#pair-" + pair);
    await expect(page.locator(`#pair-${pair}`)).toContainText("Cặp đang chờ QA");
    await expect(page.locator(`#pair-${pair}`).getByText("Bạn đang xếp thứ 1", {exact:true})).toBeVisible();
    await page.clock.fastForward(19_000);
    expect(refreshes).toBe(0);
    await page.clock.fastForward(2_000);
    await expect.poll(() => refreshes).toBe(1);
    console.log("P0 pair-only refresh passed: zero before 20 seconds; one existing interval refresh");
    await context.close();
    await db.query("update sportmap.games set open_slots=2 where id=$1", [game]);
    await db.query("select sportmap.advance_waitlist($1)", [game]);
    const [offered] = (await db.query("select status from sportmap.game_pair_requests where id=$1", [pair])).rows;
    assert.equal(offered.status, "offered");
    for (const [engine, device] of [[chromium, "Desktop Chrome"], [chromium, "Pixel 7"], [webkit, "iPhone 13"]]) {
      const engineBrowser = await engine.launch();
      const releases = [];
      try {
        await db.query("update sportmap.game_pair_requests set expires_at=now()+interval '6 seconds',inviter_confirmed=false where id=$1", [pair]);
        const ctx = await engineBrowser.newContext({ ...devices[device], baseURL: origin });
        await ctx.addCookies(browserSessionCookies(cookie,origin));
        const offeredPage = await ctx.newPage();
        let count = 0;
        await offeredPage.route("**/my-games*", async route => {
          if (isRefresh(route.request())) { count++; await new Promise(resolve => releases.push(resolve)); return route.abort().catch(()=>{}); }
          return route.continue();
        });
        await offeredPage.goto("/my-games");
        const pairCard = offeredPage.locator(`#pair-${pair}`);
        await expect(pairCard.locator('button[value="confirm"]')).toBeVisible();
        await expect(pairCard.getByText(/^Còn \d+:\d{2} để nhận suất$/)).toBeVisible();
        await expect(pairCard.locator('button[value="confirm"]')).toHaveCount(0, {timeout:8000});
        await expect(pairCard.getByRole("status")).toContainText("Đã hết hạn");
        await expect.poll(()=>count).toBe(1);
        console.log(`P0 pair offer countdown passed: ${device}; one expiry refresh`);
      } finally { await engineBrowser.close(); releases.forEach(resolve=>resolve()); }
    }
  } finally {
    await browser.close();
    await db.query("delete from sportmap.games where id=$1", [game]);
    await db.query("delete from sportmap.player_invites where id=$1", [connection]);
    await db.query("delete from auth.users where id=$1", [partner]);
  }
}

export async function checkOfferDeadline({ origin, cookie, db, gameId }) {
  await mkdir(evidence, { recursive: true });
  const saved = (await db.query("select offer_expires_at from sportmap.participations where game_id=$1 and status='offered'", [gameId])).rows[0].offer_expires_at;
  try {
    for (const [engine, device] of [[chromium, "Desktop Chrome"], [chromium, "Pixel 7"], [webkit, "iPhone 13"]]) {
      const browser = await engine.launch();
      const heldRefreshes = [];
      try {
        await db.query("update sportmap.participations set offer_expires_at=now()+interval '6 seconds' where game_id=$1 and status='offered'", [gameId]);
        const context = await browser.newContext({ ...devices[device], baseURL: origin });
        if (device === "Desktop Chrome") await context.addInitScript(() => {
          const realNow = Date.now;
          Date.now = () => realNow() + 3_600_000;
        });
        await context.addCookies(browserSessionCookies(cookie,origin));
        const page = await context.newPage();
        let refreshes = 0;
        await page.route("**/my-games*", async route => {
          if (isRefresh(route.request())) {
            refreshes++;
            await new Promise(resolve => heldRefreshes.push(resolve));
            return route.abort().catch(() => {});
          }
          return route.continue();
        });
        await page.goto("/my-games");
        const card = page.locator(`#slot-${gameId}`);
        await expect(card.getByText(/^Còn \d+:\d{2} để nhận suất$/)).toBeVisible();
        const claim = card.locator('button[value="claim"]');
        await expect(claim).toBeVisible();
        if (device === "Pixel 7") await card.screenshot({ path: evidence + "offer_countdown.png" });
        await page.waitForTimeout(1500);
        expect(refreshes).toBe(0);
        await expect(claim).toHaveCount(0, { timeout: 8000 });
        await expect(card.getByRole("status")).toContainText("Đã hết hạn");
        if (device === "Pixel 7") await card.screenshot({ path: evidence + "offer_expired.png" });
        await expect.poll(() => refreshes).toBe(1);
        console.log(`P0 offer deadline passed: ${device}; 0 requests while counting; 1 expiry refresh`);
        await context.close();
        heldRefreshes.splice(0).forEach(resolve=>resolve());
        await db.query("update sportmap.participations set offer_expires_at=now()+interval '30 seconds' where game_id=$1 and status='offered'", [gameId]);
        const resumed = await browser.newContext({ ...devices[device], baseURL: origin });
        await resumed.addCookies(browserSessionCookies(cookie,origin));
        const resumedPage = await resumed.newPage();
        let resumeRequests = 0;
        resumedPage.on("request", request=> { if (request.url().includes("/my-games") && isRefresh(request)) resumeRequests++; });
        await resumedPage.goto("/my-games");
        await expect(resumedPage.locator('button[value="claim"]')).toBeVisible();
        const resumedCountdown=resumedPage.getByText(/^Còn \d+:\d{2} để nhận suất$/);
        const initialCountdown=await resumedCountdown.textContent();
        await expect.poll(()=>resumedCountdown.textContent()).not.toBe(initialCountdown);
        await db.query("update sportmap.participations set offer_expires_at=now()-interval '1 second' where game_id=$1 and status='offered'", [gameId]);
        await resumedPage.evaluate(()=> { window.dispatchEvent(new Event("focus")); document.dispatchEvent(new Event("visibilitychange")); });
        await expect(resumedPage.locator('button[value="claim"]')).toHaveCount(0);
        expect(resumeRequests).toBe(1);
        await resumed.close();
        console.log(`P0 resume authoritative deadline passed: ${device}; focus/visibility/waitlist coalesced to one refresh`);
      } finally { await browser.close(); heldRefreshes.forEach(resolve => resolve()); }
    }
  } finally {
    await db.query("update sportmap.participations set offer_expires_at=$1 where game_id=$2 and status='offered'", [saved, gameId]);
  }
}
