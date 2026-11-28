import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium, webkit, devices, expect } from "@playwright/test";
import { browserSessionCookies } from "./browser-session.mjs";

export async function checkPendingActions({ origin, cookie, db, hostId, gameId, faults }) {
  const saved = (await db.query("select visible,display_name from sportmap.player_profiles where user_id=$1", [hostId])).rows[0];
  await db.query("update sportmap.player_profiles set visible=true,display_name=$1 where user_id=$2", ["Biệt danh thể thao rất dài để thử".slice(0,32),hostId]);
  try {
  for (const [engine, device] of [[chromium, "Desktop Chrome"], [chromium, "Pixel 7"], [webkit, "iPhone 13"]]) {
    const browser = await engine.launch();
    const partners = [];
    try {
      const context = await browser.newContext({ ...devices[device], ...(device==="Desktop Chrome"?{viewport:{width:360,height:780}}:{}), baseURL: origin });
      await context.addCookies(browserSessionCookies(cookie,origin));
      const page = await context.newPage();
      for (const answer of ["accepted", "declined", "withdrawn", "blocked", "retry"]) {
        const partner = randomUUID(), invite = randomUUID(); partners.push(partner);
        await db.query("insert into auth.users(id) values($1)", [partner]);
        await db.query("insert into sportmap.player_profiles(user_id,city_id,visible) values($1,'ho-chi-minh-city',true)", [partner]);
        await db.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status) values($1,$2,$3,'badminton','pending')", [invite, answer === "withdrawn" ? hostId : partner, answer === "withdrawn" ? partner : hostId]);
        await page.goto("/players#player-invites-panel");
        // A hash-only goto can keep the previous document after the preceding
        // action redirects to /players. Reload to fetch the newly seeded invite.
        await page.reload();
        await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
        const operation = answer === "retry" ? "declined" : answer;
        const button = page.locator(`form:has(input[name="id"][value="${invite}"]) button[value="${operation}"]`);
        const form = button.locator("..");
        if (answer === "blocked") await form.locator('input[name="confirm"]').check();
        let release, started;
        const hold = new Promise(resolve => { release = resolve; });
        const incoming = new Promise(resolve => { started = resolve; });
        let submissions = 0;
        const route = async route => {
          // Prefetched GETs may be cancelled when the context closes.
          if (route.request().method() !== "POST") return route.continue().catch(() => {});
          submissions++; started(); await hold; return route.continue();
        };
        await page.route("**/players", route);
        faults.answer = answer === "retry";
        try {
          await expect(button).toBeVisible();
          await expect(button).toBeEnabled();
          await button.evaluate(button => { button.click(); button.click(); });
          await incoming;
          await expect(button).toBeDisabled();
          await expect(button).toHaveText("Đang xử lý…");
          assert.equal(submissions, 1, "double click must send only one action");
          release();
          if (answer === "retry") {
            await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
            await expect(button).toBeEnabled();
            const [row] = (await db.query("select status from sportmap.player_invites where id=$1", [invite])).rows;
            assert.equal(row.status, "pending");
            faults.answer = false;
            await button.click();
          }
          await expect.poll(async () => (await db.query("select status from sportmap.player_invites where id=$1", [invite])).rows[0]?.status).toBe(operation);
        } finally { release(); faults.answer = false; await page.unroute("**/players", route); }
      }
      const [{id:event}]=(await db.query("insert into sportmap.game_events(game_id,kind,schedule_revision) values($1,'SlotRequested',0) returning id::text",[gameId])).rows;
      await db.query("insert into sportmap.game_inbox(recipient_id,event_id) values($1,$2) on conflict do nothing",[hostId,event]);
      await page.goto("/notifications#inbox-information");
      const mark=page.locator(`form:has(input[name="eventId"][value="${event}"]) button`);
      let releaseRead,readStarted;
      const readHold=new Promise(resolve=>{releaseRead=resolve;});
      const readIncoming=new Promise(resolve=>{readStarted=resolve;});
      let reads=0;
      await page.route("**/notifications",async route=> {
        if(route.request().method()!=="POST") return route.continue().catch(() => {});
        reads++;readStarted();await readHold;return route.continue();
      });
      try {
        await expect(mark).toBeVisible();
        await mark.evaluate(button=>{button.click();button.click();});await readIncoming;
        await expect(mark).toBeDisabled();assert.equal(reads,1);releaseRead();
        await expect(page.locator(`input[name="eventId"][value="${event}"]`)).toHaveCount(0);
        await page.reload();await expect(page.locator(`input[name="eventId"][value="${event}"]`)).toHaveCount(0);
      } finally {releaseRead();}
      console.log(`P0 pending actions passed: ${device}; accept/decline/withdraw/block intent, double-click and error retry`);
    } finally {
      faults.answer = false;
      await browser.close();
      for (const id of partners) await db.query("delete from auth.users where id=$1", [id]);
    }
  }
  } finally { await db.query("update sportmap.player_profiles set visible=$1,display_name=$2 where user_id=$3", [saved.visible,saved.display_name,hostId]); }
}
