import assert from "node:assert/strict";
import {chromium,expect} from "@playwright/test";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {createV6LocalFixture,localBuildId} from "./v6-local-runtime.mjs";

const fixture=await createV6LocalFixture();
const browser=await chromium.launch();
const timeout={timeout:12000};
const liveUrl=url=>new URL(url).pathname==="/api/live";
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const connected=page=>page.locator("[data-live-state=connected]");
const tracks=[];
const errors=[];

try {
  const context=await browser.newContext({colorScheme:"dark"});
  await context.addInitScript(()=>{
    for (const name of ["localStorage","sessionStorage"]) Object.defineProperty(window,name,{
      get() { throw new DOMException("Storage blocked by QA browser","SecurityError"); },
    });
    Object.defineProperty(document,"visibilityState",{value:"visible",configurable:true});
  });
  const primary=await context.newPage();
  primary.on("pageerror",error=>errors.push(error.message));
  const account=fixture.accounts.legacy;
  await primary.goto(fixture.origin+"/login?next=%2Faccount");
  await primary.locator("main input[name=email]").fill(account.email);
  await primary.locator("main input[name=password]").fill(account.password);
  await primary.locator("main button[type=submit]").click();
  await expect(primary).toHaveURL(/\/account$/,timeout);
  await primary.goto(fixture.origin+"/settings",{waitUntil:"load"});
  await primary.locator("select[name=palette]").selectOption("forest");
  await primary.getByRole("radio",{name:"Theo thiết bị",exact:true}).check();
  await button(primary,"Lưu thay đổi").first().click();
  await expect(primary.getByText("Đã lưu thay đổi.",{exact:true})).toBeVisible(timeout);
  await primary.reload({waitUntil:"load"});
  const form=primary.locator("form.v6-panel").filter({has:primary.locator("select[name=palette]")});
  await expect(primary.locator("html")).toHaveAttribute("data-theme","system");
  await expect(primary.locator("html")).toHaveAttribute("data-palette","forest");
  await expect(form).toHaveCSS("background-color","rgb(36, 46, 34)");
  await primary.emulateMedia({colorScheme:"light"});
  await expect(form).toHaveCSS("background-color","rgb(255, 251, 242)");
  tracks.push("system-theme-and-blocked-storage");

  await fixture.db`insert into sportmap.participations(game_id,player_id,status) values (${fixture.ids.badminton},${account.id},'confirmed')`;
  const chat=fixture.origin+"/games/"+fixture.ids.badminton+"/chat";
  let primaryRequests=0;
  primary.on("request",request=>{ if (liveUrl(request.url())) primaryRequests++; });
  await primary.goto(chat,{waitUntil:"load"});
  await expect(connected(primary)).toBeVisible(timeout);
  assert.equal(await primary.evaluate(()=>!!navigator.locks&&typeof BroadcastChannel==="function"),true);

  const second=await context.newPage();
  second.on("pageerror",error=>errors.push(error.message));
  let secondRequests=0;
  second.on("request",request=>{ if (liveUrl(request.url())) secondRequests++; });
  await second.goto(chat,{waitUntil:"load"});
  await expect(connected(second)).toBeVisible(timeout);
  assert.equal(secondRequests,0,"A same-scope peer receives BroadcastChannel packets without a second stream");

  const setVisibility=(page,value)=>page.evaluate(visibility=>{
    Object.defineProperty(document,"visibilityState",{value:visibility,configurable:true});
    document.dispatchEvent(new Event("visibilitychange"));
  },value);
  const takeover=second.waitForRequest(request=>liveUrl(request.url()),timeout);
  await setVisibility(primary,"hidden");
  await takeover;
  await expect(connected(second)).toBeVisible(timeout);
  await second.close();
  const before=primaryRequests;
  await delay(2200);
  assert.equal(primaryRequests,before,"The hidden tab leaves the stream and does not retry after peer disposal");
  const resumed=primary.waitForRequest(request=>liveUrl(request.url()),timeout);
  await setVisibility(primary,"visible");
  await resumed;
  await expect(connected(primary)).toBeVisible(timeout);
  assert.equal(primaryRequests,before+1,"Resume opens a single stream");
  tracks.push("shared-chat-stream-tab-hide-takeover-dispose-resume");

  await fixture.db`update auth.sessions set not_after=now()-interval '1 minute' where user_id=${account.id}`;
  await expect(primary.getByText("Phiên đã thay đổi. Tải lại trang để tiếp tục.",{exact:true})).toBeVisible(timeout);
  await expect(primary.locator("textarea[name=message]")).toHaveCount(0);
  tracks.push("expired-session-ends-chat-stream");
  assert.deepEqual(errors,[]);

  const output=resolve(process.env.SPORTMAP_V6_EVIDENCE_DIR ?? ".local/qa/v6/evidence");
  await mkdir(output,{recursive:true});
  const receipt={source:fixture.version,build:await localBuildId(fixture.origin),runtime:fixture.fixtureName,
    browser:browser.version(),tracks,primaryRequests,secondRequests};
  await writeFile(join(output,"session-lifecycle.json"),JSON.stringify(receipt,null,2)+"\n");
  console.log(JSON.stringify(receipt));
} finally {await browser.close();await fixture.close();}
