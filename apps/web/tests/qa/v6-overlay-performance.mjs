import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {chromium,devices,expect} from "@playwright/test";
import {accountVi} from "../../src/i18n/account-vi.ts";
import {discoveryV2Vi} from "../../src/i18n/discovery-v2-vi.ts";
import {uxV3Vi} from "../../src/i18n/ux-v3-vi.ts";
import {createV6LocalFixture,localBuildId} from "./v6-local-runtime.mjs";

const output=resolve(process.env.SPORTMAP_V6_EVIDENCE_DIR ?? ".local/qa/v6/evidence");
const profile={...devices["Pixel 7"],viewport:{width:390,height:844}};
const limits={latency:90,downloadThroughput:200_000,uploadThroughput:93_750};
const cpu=4;
const fixture=await createV6LocalFixture();
let browser;

async function metrics(cdp) {
  const {metrics}=await cdp.send("Performance.getMetrics");
  const read=name=>metrics.find(metric=>metric.name===name)?.value;
  const heapBytes=read("JSHeapUsedSize"),taskSeconds=read("TaskDuration");
  assert.ok(Number.isFinite(heapBytes)&&Number.isFinite(taskSeconds),"Chromium must report heap and task metrics");
  return {heapBytes,taskSeconds};
}

async function measure(origin,candidate) {
  const context=await browser.newContext({...profile,baseURL:origin});
  try {
    const page=await context.newPage();
    const cdp=await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions",{offline:false,...limits});
    await cdp.send("Emulation.setCPUThrottlingRate",{rate:cpu});
    await page.goto("/login?next=%2Fmy-games");
    await page.locator('main input[name="email"]').fill(fixture.accounts.legacy.email);
    await page.locator('main input[name="password"]').fill(fixture.accounts.legacy.password);
    await page.locator('main button[type="submit"]').click();
    await expect(page).toHaveURL(url=>url.pathname==="/my-games",{timeout:20_000});
    if (candidate) {
      await page.getByRole("banner").getByRole("link",{name:accountVi.home,exact:true}).click();
    } else {
      // No venue results in either view gives both maps the same fallback
      // camera. Otherwise V5 fits its result markers and loads different tiles.
      await page.goto("/?q="+encodeURIComponent("qa-empty-"+fixture.tag));
    }
    await expect(page).toHaveURL(url=>url.pathname==="/",{timeout:20_000});
    const companion=page.locator(".v6-companion");
    if (candidate) {
      await expect(page.locator("[data-live-state=connected]")).toBeVisible({timeout:20_000});
      await companion.scrollIntoViewIfNeeded();
      await expect.poll(()=>companion.locator("img").evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    }

    await cdp.send("Performance.enable");
    const before=await metrics(cdp);
    const mapButton=page.getByRole("button",{name:uxV3Vi.floatingMap,exact:true});
    const start=performance.now();
    await mapButton.click();
    const sheet=page.getByRole("dialog",{name:discoveryV2Vi.areaTitle,exact:true});
    await expect(sheet.getByText(discoveryV2Vi.defaultArea+":",{exact:false})).toBeVisible();
    const map=sheet.locator(".area-map-canvas");
    await expect(map).toHaveAttribute("aria-busy","false",{timeout:23_000});
    await expect(map.getByRole("alert")).toHaveCount(0);
    const openToReadyMs=Math.round(performance.now()-start);
    await expect(page.locator("canvas.maplibregl-canvas")).toHaveCount(1);
    if (candidate) await expect(companion).toHaveCount(0);
    const zoom=sheet.locator(".maplibregl-ctrl-zoom-in");
    await zoom.scrollIntoViewIfNeeded();
    const frameSamples=page.evaluate(()=>new Promise(resolve=>{
      const samples=[];
      let started,previous;
      function frame(time) {
        started??=time;
        if (previous!==undefined) samples.push(time-previous);
        previous=time;
        if (time-started>=1800) resolve(samples);
        else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }));
    await zoom.click();
    const frameIntervalsMs=await frameSamples;
    assert.ok(frameIntervalsMs.length>0);
    const open=await metrics(cdp);
    await page.keyboard.press("Escape");
    await expect(page.locator("canvas.maplibregl-canvas")).toHaveCount(0);
    if (candidate) await expect(companion).toBeVisible();
    const closed=await metrics(cdp);
    return {openToReadyMs,frameIntervalsMs,before,open,closed};
  } finally {await context.close();}
}

try {
  assert.equal(fixture.fixtureName,"next","Compare the same server runtime for both versions");
  assert.ok(fixture.baselineOrigin);
  const [quiet]=await fixture.db`select c.id from sportmap.cities c where c.country_code='VN' and not exists(
    select from sportmap.venues v join sportmap.games g on g.venue_id=v.id where v.city_id=c.id) order by c.id limit 1`;
  assert.ok(quiet,"The overlay fixture needs a province without games");
  await fixture.db`update sportmap.player_profiles set city_id=${quiet.id} where user_id=${fixture.accounts.legacy.id}`;
  browser=await chromium.launch();
  const results={v5:[],v6:[]};
  const origins={v5:fixture.baselineOrigin,v6:fixture.origin};
  for (const order of [["v5","v6"],["v6","v5"],["v5","v6"]]) {
    for (const version of order) results[version].push(await measure(origins[version],version==="v6"));
  }
  const receipt={source:fixture.version,build:await localBuildId(fixture.origin),
    baselineBuild:await localBuildId(fixture.baselineOrigin),browser:browser.version(),viewport:profile.viewport,
    limits,cpu,runtime:fixture.fixtureName,scope:"Chromium-rendered frame intervals and JS heap on loopback, with emulated CPU and network limits. Both maps use the same fallback camera with no venue results.",results};
  await mkdir(output,{recursive:true});
  await writeFile(join(output,"performance-overlay.json"),JSON.stringify(receipt,null,2)+"\n");
  console.log(JSON.stringify({build:receipt.build,samples:results.v6.length}));
} finally {
  try {await browser?.close();}
  finally {await fixture.close();}
}
