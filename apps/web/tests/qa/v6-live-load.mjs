import assert from "node:assert/strict";
import {chromium,expect} from "@playwright/test";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {createV6LocalFixture,localBuildId} from "./v6-local-runtime.mjs";

const fixture=await createV6LocalFixture();
const browser=await chromium.launch();
const origin=fixture.origin;
assert.equal(new URL(origin).hostname,"127.0.0.1");
const watchers=["home","activity","inbox"];
const cycles=Number(process.env.SPORTMAP_V6_LIVE_CYCLES ?? 1);
assert.ok(Number.isInteger(cycles)&&cycles>=1&&cycles<=6,"Use between one and six live load cycles");
const sustained=cycles>1;

try {
  const credentials=[];
  for (const user of Object.values(fixture.accounts)) {
    const context=await browser.newContext();
    try {
      const page=await context.newPage();
      const destination="/my-games#activity-action";
      await page.goto(origin+"/login?next="+encodeURIComponent(destination));
      await page.locator("main input[name=email]").fill(user.email);
      await page.locator("main input[name=password]").fill(user.password);
      await page.locator("main button[type=submit]").click();
      await expect(page).toHaveURL(origin+destination,{timeout:12000});
      const cookies=await context.cookies(origin);
      assert.ok(cookies.some(({name})=>name.startsWith("sportmap-auth")));
      credentials.push(cookies.map(({name,value})=>name+"="+value).join("; "));
    } finally {await context.close();}
  }

  async function watch(cookies,scope,cycle) {
    const start=performance.now();
    const response=await fetch(origin+"/api/live",{method:"POST",signal:AbortSignal.timeout(sustained?32_000:15_000),
      headers:{Origin:origin,Cookie:cookies,"Content-Type":"application/json","x-sportmap-live":"stream"},
      body:JSON.stringify({scope,target:null,cards:scope==="home"?Object.values(fixture.ids):[]})});
    assert.equal(response.status,200);
    assert.match(response.headers.get("content-type"),/^application\/x-ndjson/);
    const decoder=new TextDecoder();
    const packetTimes=[];
    let pending="",id=null;
    for await (const chunk of response.body) {
      pending+=decoder.decode(chunk,{stream:true});
      assert.ok(pending.length<65536);
      let end;
      while ((end=pending.indexOf("\n"))!==-1) {
        const packet=JSON.parse(pending.slice(0,end));
        pending=pending.slice(end+1);
        id ||= packet.id;
        assert.equal(packet.id,id);
        assert.equal(packet.seq,packetTimes.length+1);
        assert.equal(packet.value.status,"ok");
        packetTimes.push(Math.round(performance.now()-start));
      }
      if (!sustained&&packetTimes.length>=3) break;
    }
    assert.ok(packetTimes.length>=3,"Each watcher receives at least three packets");
    const durationMs=Math.round(performance.now()-start);
    if (sustained) {
      assert.equal(pending,"","The Worker leaves no partial packet at stream close");
      assert.ok(durationMs>=20_000,`Stream closed early in cycle ${cycle} (${scope}): ${durationMs} ms`);
    }
    return {id,scope,cycle,packetTimes,durationMs};
  }

  const start=performance.now();
  const samples=[];
  for (let cycle=1;cycle<=cycles;cycle++) {
    samples.push(...await Promise.all(credentials.flatMap(cookie=>watchers.map(scope=>watch(cookie,scope,cycle)))));
  }
  const durationMs=Math.round(performance.now()-start);
  assert.equal(new Set(samples.map(row=>row.id)).size,samples.length,"Each stream and renewal gets its own ID");
  await delay(1700);
  assert.doesNotMatch(fixture.diagnostic(),/Unable to enqueue/);
  const results=samples.map(({id,...row})=>row);
  const first=results.map(row=>row.packetTimes[0]).sort((a,b)=>a-b);
  const receipt={source:fixture.version,build:await localBuildId(origin),runtime:fixture.fixtureName,
    syntheticAccounts:credentials.length,concurrentStreams:credentials.length*watchers.length,cycles,durationMs,
    firstPacketP95Ms:first[Math.ceil(first.length*.95)-1],results};
  const output=resolve(process.env.SPORTMAP_V6_EVIDENCE_DIR ?? ".local/qa/v6/evidence");
  await mkdir(output,{recursive:true});
  await writeFile(join(output,sustained?"live-sustained.json":"live-concurrency.json"),JSON.stringify(receipt,null,2)+"\n");
  console.log(JSON.stringify({cycles,durationMs,concurrentStreams:receipt.concurrentStreams,
    streams:results.length,firstPacketP95Ms:receipt.firstPacketP95Ms}));
} finally {await browser.close();await fixture.close();}
