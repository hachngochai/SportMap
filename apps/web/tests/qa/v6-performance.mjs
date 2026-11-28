import assert from "node:assert/strict";
import {chromium,devices,expect} from "@playwright/test";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {gzipSync} from "node:zlib";
import {randomUUID} from "node:crypto";
import {createV6LocalFixture,localBuildId} from "./v6-local-runtime.mjs";

const fixture=await createV6LocalFixture();
assert.ok(fixture.baselineOrigin);
const output=resolve(process.env.SPORTMAP_V6_EVIDENCE_DIR ?? ".local/qa/v6/evidence");
await mkdir(output,{recursive:true});
const browser=await chromium.launch();
const rounds=Number(process.env.SPORTMAP_V6_MEASURE_SAMPLES ?? 30);
assert.ok(Number.isInteger(rounds) && rounds>0 && rounds<=60);
const network=process.env.SPORTMAP_V6_MEASURE_NETWORK ?? "loopback";
assert.ok(network==="loopback"||network==="throttled");
const limits=network==="throttled"?{latency:90,downloadThroughput:200_000,uploadThroughput:93_750,cpu:4}:null;

function installVitals() {
  window.vitals={lcp:null,cls:0,interaction:null,longTasks:0,longestTask:0};
  try {new PerformanceObserver(list => {
    const latest=list.getEntries().at(-1);
    if (latest) window.vitals.lcp=latest.startTime;
  }).observe({type:"largest-contentful-paint",buffered:true});} catch {}
  try {new PerformanceObserver(list => {
    for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.vitals.cls+=entry.value;
  }).observe({type:"layout-shift",buffered:true});} catch {}
  try {new PerformanceObserver(list => {
    for(const entry of list.getEntries()) if(entry.interactionId) window.vitals.interaction=Math.max(window.vitals.interaction??0,entry.duration);
  }).observe({type:"event",buffered:true,durationThreshold:16});} catch {}
  try {new PerformanceObserver(list => {
    for (const long of list.getEntries()) { window.vitals.longTasks++;window.vitals.longestTask=Math.max(long.duration,window.vitals.longestTask); }
  }).observe({type:"longtask",buffered:true});} catch {}
}

async function measure(tab,origin,cache) {
  await tab.goto(origin,{waitUntil:"load"});
  await expect(tab.locator("main h1").first()).toBeVisible();
  await expect(tab.locator(".unified-search input")).toBeVisible();
  await tab.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  await tab.waitForFunction(()=>typeof window.vitals.lcp==="number");
  const data=await tab.evaluate(() => {
    const timing=performance.getEntriesByType("navigation")[0];
    return {ttfb:Math.round(timing.responseStart),dom:Math.round(performance.now())};
  });
  await tab.locator(".unified-search input").click();
  await tab.waitForTimeout(160);
  const report=await tab.evaluate(() => ({...window.vitals,
    scripts:[...new Set(performance.getEntriesByType("resource").filter(row=>row.name.includes("/_next/static/")&&row.name.endsWith(".js")).map(row=>row.name))],
  }));
  return {cache,...data,...report};
}
const percentile=(rows,p)=>rows.length?rows.sort((a,b)=>a-b)[Math.ceil(p*rows.length)-1]:null;
function describe(rows) {
  const columns=["ttfb","dom","lcp","cls","interaction","longTasks","longestTask"];
  return Object.fromEntries(columns.map(key=>{
    const values=rows.map(row=>row[key]).filter(Number.isFinite);
    return [key,{count:values.length,p50:percentile(values,.50),p75:percentile(values,.75),p95:percentile(values,.95)}];
  }));
}

try {
  const entries=[];
  const origins={v5:fixture.baselineOrigin,v6:fixture.origin};
  const mobile={...devices["Pixel 7"],viewport:{width:390,height:844}};
  const profiles=limits?{mobile}:{desktop:{viewport:{width:1440,height:900}},mobile};
  for(const [kind,profile] of Object.entries(profiles)) {
    const samples={v5:[],v6:[]};
    const assets={};
    for (let run=0;run<rounds;run++) {
      for (const version of run%2===0?["v5","v6"]:["v6","v5"]) {
        const context=await browser.newContext(profile);
        try {
          await context.addInitScript(installVitals);
          const page=await context.newPage(),target=origins[version];
          if (limits) {
            const cdp=await context.newCDPSession(page);
            const {cpu,...bandwidth}=limits;
            await cdp.send("Network.enable");
            await cdp.send("Network.emulateNetworkConditions",{offline:false,...bandwidth});
            await cdp.send("Emulation.setCPUThrottlingRate",{rate:cpu});
          }
          const initial=await measure(page,target,"new-context");
          if (!assets[version]) {
            const sizes=[];
            for(const url of initial.scripts) {
              const response=await context.request.get(url);
              assert.ok(response.ok());
              sizes.push(gzipSync(await response.body()).length);
            }
            assets[version]={count:sizes.length,gzip:sizes.reduce((sum,bytes)=>sum+bytes,0)};
          }
          samples[version].push(initial,await measure(page,target,"same-context"));
        } finally {await context.close();}
      }
    }
    entries.push({kind,assets,samples,summary:Object.fromEntries(Object.entries(samples).map(([version,rows])=>
      [version,Object.fromEntries(["new-context","same-context"].map(cache=>[cache,describe(rows.filter(row=>row.cache===cache))]))]))});
  }
  const data={source:fixture.version,baselineBuild:await localBuildId(fixture.baselineOrigin),candidateBuild:await localBuildId(fixture.origin),
    runtime:fixture.fixtureName,browser:browser.version(),rounds,network,limits,
    environment:"Loopback real Auth/PostgREST, Chromium emulation. One scripted interaction per visit. Lab only.",
    assets:{companion:await fixtureAsset("/v6/companion.webp")},entries};
  const receipt=join(output,`performance-${network}.json`);
  await writeFile(receipt,JSON.stringify(data,null,2));
  data.query=await measureQueries();
  await writeFile(receipt,JSON.stringify(data,null,2));
  console.log(JSON.stringify({baselineBuild:data.baselineBuild,candidateBuild:data.candidateBuild,rounds,
    results:entries.map(({kind,assets,summary})=>({kind,assets,summary})),query:data.query.map(({scope,candidates,p50,p95})=>({scope,candidates,p50,p95}))},null,2));
} finally {await browser.close();await fixture.close();}

async function fixtureAsset(path) {
  const response=await fetch(fixture.origin+path);
  assert.ok(response.ok);
  return (await response.arrayBuffer()).byteLength;
}

async function measureQueries() {
  const reports=[];
  const completed=new Error("Rollback query benchmark data");
  try {
    await fixture.db.begin(async tx => {
      const dense=6_000, session=randomUUID(), actor=fixture.accounts.legacy.id;
      const prefix="v6-query-"+fixture.tag+"-";
      await tx`insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
        select ${prefix}::text||seq,'badminton','sample-thao-dien','Kèo đo QA','QA query sample',
          now()+interval '1 day'+seq*interval '1 minute',3,'all',0,'open',${fixture.accounts.admin.id}
        from generate_series(1,${dense}::int) as seed(seq)`;
      await tx`analyze sportmap.games`;
      await tx`insert into auth.sessions(id,user_id) values (${session},${actor})`;
      await tx`select set_config('request.jwt.claim.sub',${actor},true),
        set_config('request.jwt.claims',${JSON.stringify({sub:actor,session_id:session})},true)`;
      const [quiet]=await tx`select c.id from sportmap.cities c where c.country_code='VN' and not exists(
        select from sportmap.venues v join sportmap.games g on g.venue_id=v.id where v.city_id=c.id) order by c.id limit 1`;
      assert.ok(quiet);
      const watched=Array.from({length:24},(_,i)=>prefix+(i+1));
      async function sample(scope,candidates,query,verify) {
        verify((await query())[0].value);
        const samples=[];
        for (let index=0;index<30;index++) {
          const start=performance.now();
          verify((await query())[0].value);
          samples.push(Number((performance.now()-start).toFixed(2)));
        }
        reports.push({scope,candidates,samples,p50:percentile([...samples],.5),p95:percentile([...samples],.95)});
      }
      await tx`set local role authenticated`;
      const revision=async()=> (await tx`select public.sportmap_v6_recommendation_context()->>'revision' as value`)[0].value;
      const recommendation=key=>tx`select public.sportmap_v6_recommendations('VN',${key},now()) as value`;
      const denseRevision=await revision();
      await sample("recommendations-dense",dense,()=>recommendation(denseRevision),value=>assert.equal(value.results.length,5));
      await sample("live-home",watched.length,()=>tx`select public.sportmap_v6_live_snapshot('home',null,
        array(select jsonb_array_elements_text(${JSON.stringify(watched)}::text::jsonb))) as value`,
        value=>assert.equal(Object.values(value.slots).filter(Boolean).length,24));
      await tx`reset role`;
      await tx`update sportmap.player_profiles set city_id=${quiet.id} where user_id=${actor}`;
      await tx`set local role authenticated`;
      const sparseRevision=await revision();
      await sample("recommendations-empty-province",0,()=>recommendation(sparseRevision),value=>assert.deepEqual(value,{status:"ok",results:[]}));
      throw completed;
    });
  } catch (error) { if (error!==completed) throw error; }
  return reports;
}
