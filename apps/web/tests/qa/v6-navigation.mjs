import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {chromium,devices,expect,webkit} from "@playwright/test";
import {createV6LocalFixture,localBuildId} from "./v6-local-runtime.mjs";

assert.equal(process.env.SPORTMAP_V6_LIVE_TRANSPORT,"periodic");
const fixture = await createV6LocalFixture();
const engine = process.env.SPORTMAP_V6_BROWSER ?? "chromium";
assert.ok(["chromium","webkit"].includes(engine));
const browser = await (engine === "webkit" ? webkit : chromium).launch();
const profile = engine === "webkit" ? devices["iPhone 13"] : {viewport:{width:1440,height:960}};
const context = await browser.newContext({...profile,baseURL:fixture.origin});
const page = await context.newPage();
const timeout = {timeout:15_000};
const pathOf = url => new URL(url).pathname;
const livePath = "/api/live";
const track = [];
const errors = [];
const live = target => target.locator("[data-live-state=periodic]");
const tab = section => page.locator(`nav a[data-section=${section}]`);

function collect(current) {
  current.on("pageerror",error => errors.push(error.message));
  current.on("response",response => {
    if (response.url().startsWith(fixture.origin) && response.status()>=500) {
      errors.push(`${response.status()} ${pathOf(response.url())}`);
    }
  });
}

try {
  collect(page);
  const guest = await context.request.get("/players",{maxRedirects:0});
  assert.equal(guest.status(),307);
  assert.match(guest.headers()["location"],/\/login\?next=%2Fplayers$/);
  assert.match(guest.headers()["cache-control"],/no-store/);
  track.push("guest-direct-redirect");

  const actor = fixture.accounts.legacy;
  const friend = fixture.accounts.other;
  await fixture.db.begin(async tx => {
    await tx`select set_config('request.jwt.claim.sub',${friend.id},true)`;
    const [saved] = await tx`select public.sportmap_save_discovery_profile_v5('ho-chi-minh-city','hidden','weekend','practice',
      array['badminton'],'','Bạn thử chuyển tab','','{}',null,'{}','{}',null) as status`;
    assert.equal(saved.status,"saved");
    await tx`insert into sportmap.player_invites(sender_id,recipient_id,sport_id,status)
      values (${friend.id},${actor.id},'badminton','pending')`;
  });
  await page.goto("/login?next=%2Fplayers");
  await page.locator('main input[name="email"]').fill(actor.email);
  await page.locator('main input[name="password"]').fill(actor.password);
  await page.locator('main button[type="submit"]').click();
  await expect(page).toHaveURL(url=>url.pathname==="/players",timeout);
  const friends = page.locator("#player-invites-panel > summary");
  await friends.click();
  await expect(page.locator("#player-invites").getByRole("button",{name:"Đồng ý",exact:true})).toBeVisible(timeout);
  await tab("explore").click();
  await expect(page).toHaveURL(url=>url.pathname==="/",timeout);
  await expect(live(page)).toBeVisible(timeout);
  track.push("signed-in-players-invite-and-explore");

  const navigations = [];
  let releaseActivity;
  const hold = new Promise(resolve => { releaseActivity = resolve; });
  const tabs = new Set(["/","/players","/my-games","/notifications"]);
  const routeTab = async route => {
    const request = route.request();
    const path = pathOf(request.url());
    if (request.method()==="GET" && tabs.has(path) && request.headers().rsc === "1") {
      navigations.push(path);
      if (path === "/my-games") await hold;
    }
    await route.continue();
  };
  await page.route("**/*",routeTab);
  try {
    await tab("activity").click();
    await expect.poll(()=>navigations.includes("/my-games"),timeout).toBe(true);
    await tab("players").click();
    await tab("explore").click();
    await tab("inbox").click();
    assert.deepEqual(navigations,["/my-games"],"Queued taps do not start concurrent renders");
  } finally { releaseActivity(); }
  await expect(page).toHaveURL(url=>url.pathname==="/notifications",timeout);
  await expect(live(page)).toBeVisible(timeout);
  assert.deepEqual(navigations,["/my-games","/notifications"],"Only the final queued tab is rendered");
  await page.unroute("**/*",routeTab);
  await page.goBack();
  await expect(page).toHaveURL(url=>url.pathname==="/my-games",timeout);
  await expect(tab("activity")).toHaveAttribute("aria-current","location");
  track.push("rapid-taps-last-intent-and-back");

  for (let round=0; round<3; round++) {
    for (const [section,path] of [["activity","/my-games"],["inbox","/notifications"],["explore","/"],["players","/players"]]) {
      await tab(section).click();
      await expect(page).toHaveURL(url=>url.pathname===path,timeout);
      await expect(page.locator("main h1").first()).toBeVisible(timeout);
    }
  }
  track.push("twelve-signed-in-tab-transitions");

  await page.goto("/feedback");
  await expect(live(page)).toBeVisible(timeout);
  const scope = {scope:"feedback",target:null,cards:[]};
  const legacyStream = await context.request.post(livePath,{headers:{Origin:fixture.origin,"x-sportmap-live":"stream"},data:scope});
  assert.equal(legacyStream.status(),409);
  const snapshot = await context.request.post(livePath,{headers:{Origin:fixture.origin},data:scope});
  assert.equal(snapshot.status(),200);
  assert.match(snapshot.headers()["content-type"],/^application\/json/);
  assert.equal((await snapshot.json()).value.status,"ok");
  track.push("legacy-stream-falls-back-to-one-authenticated-snapshot");

  const peer = await context.newPage();
  collect(peer);
  let peerRequests = 0;
  peer.on("request",request => { if (pathOf(request.url())===livePath) peerRequests++; });
  await peer.goto("/feedback");
  await expect(live(peer)).toBeVisible(timeout);
  const supportsSharedReads = await peer.evaluate(()=>typeof BroadcastChannel !== "undefined" && !!navigator.locks);
  if (supportsSharedReads) {
    await delay(900);
    assert.equal(peerRequests,0,"Opening a second visible tab shares a fresh snapshot");
  }
  await fixture.db`update auth.sessions set not_after=now()-interval '1 minute' where user_id=${actor.id}`;
  await expect(peer.getByText("Phiên đã thay đổi. Tải lại trang để tiếp tục.",{exact:true}).first()).toBeVisible(timeout);
  track.push("two-tabs-and-session-expiry");
  assert.deepEqual(errors,[]);
  const output=resolve(process.env.SPORTMAP_V6_EVIDENCE_DIR ?? ".local/qa/v6/evidence");
  await mkdir(output,{recursive:true});
  const receipt={source:fixture.version,build:await localBuildId(fixture.origin),runtime:fixture.fixtureName,
    browser:engine,browserVersion:browser.version(),queuedNavigations:navigations,sharedSnapshot:supportsSharedReads,track};
  await writeFile(join(output,`${engine}-navigation-periodic.json`),JSON.stringify(receipt,null,2)+"\n");
  console.log(JSON.stringify(receipt));
} finally {
  try { await browser.close(); } finally { await fixture.close(); }
}
