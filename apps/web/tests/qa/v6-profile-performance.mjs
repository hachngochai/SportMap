import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { resolve, join } from "node:path";
import { chromium, expect, request } from "@playwright/test";
import { createV6LocalFixture, localBuildId } from "./v6-local-runtime.mjs";

assert.equal(process.env.SPORTMAP_V6_RUNTIME, "workerd");
const fixture = await createV6LocalFixture();
const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: fixture.origin });
let client;
const providerRPC = /pgrst_source.*?"(sportmap_[a-z0-9_]+)"\(/is;
const userClockTicks = Number(execFileSync("getconf", ["CLK_TCK"], {encoding:"utf8"}));
const visibleName = "Tên đo hồ sơ " + fixture.tag;
async function rpcCounts() {
  return (await fixture.db.unsafe("select query, calls::int from pg_stat_statements where query like '%pgrst_source%' and query like '%sportmap_%'"))
    .reduce((counts,row)=>{
      const name=providerRPC.exec(row.query)?.[1];
      if(name)counts[name]=(counts[name]??0)+row.calls;
      return counts;
    }, {});
}
async function cpuClock() {
  const processes = await readdir("/proc");
  const workers = [];
  const parents = new Map();
  for (const pid of processes.filter(name => /^\d+$/.test(name))) {
    const stat = await readFile("/proc/" + pid + "/stat", "utf8").catch(() => "");
    if (!stat) continue;
    const columns = stat.slice(stat.indexOf(") ") + 2).trim().split(/\s+/);
    parents.set(pid, columns[1]);
    if (stat.includes("(workerd)") && columns[0] !== "Z") {
      workers.push({pid, ticks:Number(columns[11])+Number(columns[12])});
    }
  }
  const own = workers.filter(worker => {
    let pid=worker.pid;
    while (pid && pid !== "0" && pid !== String(process.pid)) pid=parents.get(pid);
    return pid === String(process.pid);
  });
  assert.ok(own.length > 0, "Expected an active descendant workerd");
  return { pid: own.map(worker => worker.pid).sort().join(","), ticks: own.reduce((sum, worker) => sum + worker.ticks,0) };
}
async function measure(path,headers,contentType) {
  const count = 32;
  const go = async () => {
    const start=performance.now();
    const response=await client.get(path,{headers,maxRedirects:0});
    assert.equal(response.status(),200);
    assert.match(response.headers()["content-type"],contentType);
    assert.match(response.headers()["cache-control"],/no-store/);
    assert.ok((await response.text()).includes(visibleName),"Response contains the permitted profile");
    const time=performance.now()-start;
    await response.dispose();
    return time;
  };
  for (let i=0;i<5;i++) await go();
  const calls=await rpcCounts();
  const before=await cpuClock();
  const samples=[];
  for (let i=0;i<count;i++) samples.push(await go());
  const after=await cpuClock();
  assert.equal(before.pid,after.pid);
  const final=await rpcCounts();
  const deltas=Object.fromEntries(Object.keys(final).map(key=>[key,final[key]-(calls[key]??0)]).filter(([,value])=>value>0));
  samples.sort((a,b)=>a-b);
  return {count,cpuMeanMs:+((after.ticks-before.ticks)*1000/userClockTicks/count).toFixed(2),
    httpP50Ms:+samples[Math.floor(count/2)].toFixed(2),httpP95Ms:+samples[Math.floor(count*.95)].toFixed(2),rpcs:deltas};
}
try {
  const {legacy:viewer,other:person}=fixture.accounts;
  await fixture.db.begin(async tx => {
    await tx.unsafe("select set_config('request.jwt.claim.sub',$1,true)",[person.id]);
    const [saved]=await tx.unsafe("select public.sportmap_save_discovery_profile_v5("+
      "'ho-chi-minh-city','profile','weekend','practice',array['badminton'],'',$1,'','{}','v1:14335:4789','{}','{}',null) status",[visibleName]);
    assert.equal(saved.status,"saved");
  });
  const [profile]=await fixture.db.unsafe("select id from sportmap.player_profiles where user_id=$1",[person.id]);
  const path="/players/"+profile.id;
  const page=await context.newPage();
  await page.goto("/login?next=%2F");
  await page.locator('main input[name="email"]').fill(viewer.email);
  await page.locator('main input[name="password"]').fill(viewer.password);
  await page.locator('main button[type="submit"]').click();
  const link = page.getByRole("link",{name:visibleName,exact:true}).and(page.locator('a[href="' + path + '"]'));
  await expect(link).toBeVisible({timeout:15_000});
  const navigation=page.waitForRequest(req=>new URL(req.url()).pathname===path&&req.headers().rsc==="1");
  await link.click();
  const clicked=await navigation;
  await expect(page.getByRole("heading",{name:visibleName,exact:true})).toBeVisible({timeout:15_000});
  const rsc=Object.fromEntries(Object.entries(clicked.headers()).filter(([key])=> key==="rsc" || key.startsWith("next-")));
  client=await request.newContext({baseURL:fixture.origin,storageState:await context.storageState()});
  await context.close();
  await delay(400);
  const report={source:fixture.version, build:await localBuildId(fixture.origin), runtime:"local workerd in WSL",
    html:await measure(path,{},/^text\/html/),rsc:await measure(clicked.url(),rsc,/^text\/x-component/)};
  assert.ok(Object.keys(report.html.rpcs).length,"Isolated PostgREST call counts are available");
  const dest=resolve(process.env.SPORTMAP_V6_EVIDENCE_DIR ?? ".local/qa/v6/evidence");
  await mkdir(dest,{recursive:true});
  await writeFile(join(dest,"profile-cpu.json"),JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify(report));
} finally {
  try {
    await client?.dispose(); await browser.close();
    await fixture.db.unsafe("update sportmap.player_profiles set visible=false where user_id=$1",[fixture.accounts.other.id]);
  } finally { await fixture.close(); }
}
