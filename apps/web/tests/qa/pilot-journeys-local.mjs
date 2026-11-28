import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium, expect } from "@playwright/test";
import { browserState } from "./lib.mjs";

export async function verifyPilotJourneys({ config, db, host, searcher, shared }) {
  const game = "journey-" + randomUUID();
  await db`
    insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
    values (${game},'badminton','sample-thao-dien','Kèo QA phễu','Journey QA fixture',now()+interval '1 hour',4,'all',0,'open',${host.actor.uuid})
  `;
  await db`insert into sportmap.pilot_game_classification values (${game},'real')`;
  await db`insert into sportmap.pilot_player_enrolment values (${searcher.actor.uuid},'VN'),(${shared.actor.uuid},'VN')`;
  const browser = await chromium.launch();
  try {
    const open = async (actor) => {
      const context = await browser.newContext({ baseURL: config.origin, storageState: await browserState({ config }, actor) });
      return context.newPage();
    };
    const [search, share] = await Promise.all([open(searcher), open(shared)]);
    const response = await search.request.post("/api/discovery/games", {
      headers: { Origin: config.origin },
      data: { area: { mode: "radius", center: { lng: 106.735, lat: 10.805 }, radiusKm: 3 }, sportId: "badminton" },
    });
    assert.equal(response.status(), 200);
    const result = (await response.json()).results.find(item => item.game.id === game);
    assert.match(result.pilotReceipt, /^[A-Za-z0-9._-]{80}$/);
    const detail = "/games/" + game;
    await search.goto(detail + "?journey=" + result.pilotReceipt);
    await expect.poll(async () => (await db`
      select exists(select from sportmap.pilot_game_journeys where game_id=${game} and source='search') as opened
    `)[0].opened).toBe(true);
    const sharedLogin = await fetch(config.origin + detail + "/join?from=share", { redirect: "manual" });
    assert.equal(sharedLogin.status, 307);
    assert.match(sharedLogin.headers.get("location"), /%3Ffrom%3Dshare$/);
    await share.goto(detail + "?from=share");
    for (const page of [search, share]) {
      if(page===search) assert.equal(new URL(await page.getByRole("link",{name:"Xin suất",exact:true}).getAttribute("href"),config.origin).searchParams.get("journey")===result.pilotReceipt,true,"Search join link preserves its receipt");
      await page.getByRole("link", { name: "Xin suất" }).click();
      await expect(page.locator('input[name="pilotMarker"]')).toHaveValue(page===search?result.pilotReceipt:"share");
      await page.getByRole("button", { name: "Gửi yêu cầu xin suất" }).click();
      await expect(page.getByText("Đang chờ chủ kèo duyệt.")).toBeVisible();
    }
    const recorded = await db`
      select source, requested_at is not null as requested from sportmap.pilot_game_journeys where game_id = ${game} order by source
    `;
    assert.deepEqual([...recorded], [{ source: "search", requested: true }, { source: "share", requested: true }]);
    console.log("Pilot browser journeys passed: search receipt, detail, slot request and shared link login return");
  } finally {
    await browser.close();
  }
}
