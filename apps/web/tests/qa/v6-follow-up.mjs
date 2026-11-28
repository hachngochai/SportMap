import assert from "node:assert/strict";
import {chromium,webkit,devices,expect} from "@playwright/test";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {createV6LocalFixture,localBuildId} from "./v6-local-runtime.mjs";
import {checkOfferAuthority,checkReadingPosition} from "./v6-edge-live.mjs";
import {checkLocationPermission,checkTravelAndRadar} from "./v6-edge-location.mjs";
import {checkSmallLayout,checkReducedEffects,checkCompanionLifecycle} from "./v6-edge-ui.mjs";
import {checkThemeSurfaces} from "./v6-edge-theme.mjs";
import {checkActionReturn} from "./v6-edge-onboarding.mjs";

const cases = {
  "ON04":checkActionReturn,
  "ON06":checkLocationPermission,
  "PE06":checkTravelAndRadar,
  "UI04":checkSmallLayout,
  "TH01":checkThemeSurfaces,
  "TH06":checkReducedEffects,
  "RT05":checkOfferAuthority,
  "RT06":checkReadingPosition,
  "MC03":checkCompanionLifecycle,
};

const engine=process.env.SPORTMAP_V6_BROWSER ?? "chromium";
const browserTypes={chromium,webkit};
assert.ok(engine in browserTypes,"Use Chromium or WebKit");
const selected=(process.env.SPORTMAP_V6_CASES ?? Object.keys(cases).join(",")).split(",");
assert.ok(selected.length>0&&selected.every(id=>id in cases),"Select a valid V6 follow-up case");
const device=engine==="webkit" ? "iPhone 13" : "Pixel 7";
const viewport={width:390,height:844};
const fixture=await createV6LocalFixture();
const output=resolve(process.env.SPORTMAP_V6_EVIDENCE_DIR ?? ".local/qa/v6/follow-up");
const prefix=fixture.fixtureName+"-"+engine+"-follow-up";
const outputRows=[];
let browser;

async function signIn(page,user) {
  await page.goto("/login?next=%2Faccount");
  await page.locator('input[name="email"]').fill(user.email);
  await page.locator('input[name="password"]').fill(user.password);
  await page.locator('main button[type="submit"]').click();
  await expect(page).toHaveURL(/\/(account|onboarding)(?:\?|$)/,{timeout:12000});
}

try {
  browser=await browserTypes[engine].launch();
  await mkdir(output,{recursive:true});
  const build=await localBuildId(fixture.origin);
  for (const id of selected) {
    const context=await browser.newContext({...devices[device],viewport,baseURL:fixture.origin});
    const page=await context.newPage();
    const errors=[];
    context.on("weberror",problem=>errors.push(problem.error().message));
    const screenshot=(label,target=page)=>target.screenshot({path:join(output,`${prefix}-${id.toLowerCase()}-${label}.png`),animations:"disabled",scale:"css"});
    try {
      const checks=await cases[id]({browser,page,context,fixture,screenshot,signIn});
      assert.deepEqual(errors,[],"Browser JavaScript errors");
      outputRows.push({id:`V6-${id}`,status:"PASS",checks});
      console.log(`PASS V6-${id} ${checks.length} checks`);
    } catch (error) {
      outputRows.push({id:`V6-${id}`,status:"FAIL",error:error.message.split("\n")[0]});
      await screenshot("failure").catch(()=>{});
      console.error(`FAIL V6-${id}`,error);
    } finally {await context.close();}
  }
  assert.doesNotMatch(fixture.diagnostic(),/Unable to enqueue/);
  const result={source:fixture.version,build,runtime:fixture.fixtureName,browser:engine,browserVersion:browser.version(),device,viewport,cases:outputRows};
  await writeFile(join(output,prefix+".json"),JSON.stringify(result,null,2)+"\n");
  if (outputRows.some(row=>row.status==="FAIL")) process.exitCode=1;
} finally {
  try { await browser?.close(); }
  finally { await fixture.close(); }
}
