import assert from "node:assert/strict";
import path from "node:path";
import {request} from "@playwright/test";
import {load,actorSession,browserState,saveManifest,safeFailure,database,qaRoot,privateJson} from "./lib.mjs";
export async function runHostedSmoke(){
 const state=await load(),{config,manifest}=state;
 if(config.target!=="hosted") throw new Error("Hosted target required.");
 async function check(name,fn){
  try{await fn();manifest.results.push({name,environment:"hosted",status:"PASS"});console.log("PASS "+name);}
  catch(e){manifest.results.push({name,environment:"hosted",status:"FAIL",error:safeFailure(e)});console.log("FAIL "+name+": "+safeFailure(e).message);process.exitCode=1;}
  await saveManifest(state);
 }
 await check("Cloudflare Access blocks an unauthenticated request before the Worker",async()=>{
  const response=await fetch(config.origin,{redirect:"manual"});
  assert.equal(response.status,302);
  assert.match(response.headers.get("location"),/cloudflareaccess\.com/);
 });
 const actor=await actorSession(state,0,{existingOnly:true});
 const http=await request.newContext({baseURL:config.origin,storageState:await browserState(state,actor),maxRedirects:0});
 try{
  await check("Deployed account resolves this staging's synthetic Auth identity",async()=>{
   const r=await http.get("/account");assert.equal(r.status(),200);
   assert.ok((await r.text()).includes(actor.actor.email));
  });
  await check("Hosted calendar exports a real fixture without reserving a seat",async()=>{
   const id=manifest.games.find(g=>g.kind==="history").id;
   const r=await http.get("/games/"+id+"/calendar.ics");assert.equal(r.status(),200);
   assert.match(r.headers()["content-type"],/^text\/calendar/);
   const body=await r.text();assert.ok(body.includes("BEGIN:VCALENDAR"));assert.ok(body.includes(id));assert.ok(!body.includes("@sportmap.test"));
   assert.equal((await http.get("/games/nonexistent-qa-game/calendar.ics")).status(),404);
  });
  await check("Hosted discovery rejects malformed input and accepts a bounded public-venue query",async()=>{
   assert.equal((await http.post("/api/discovery/games",{data:{area:{mode:"radius",center:{lat:0,lng:0},radiusKm:999}}})).status(),400);
   const r=await http.post("/api/discovery/games",{data:{area:{mode:"bounds",bounds:{west:102,south:8,east:110,north:24}},sportId:"badminton",level:"intermediate"}});
   assert.equal(r.status(),200);const body=await r.json();assert.ok(body.results.length>0);
   assert.ok(body.results.every(row=>row.game.level==="intermediate"));
  });
 } finally{await http.dispose();}
 const db=database(config);
 try{
  await check("Hosted Cron schedules remain enabled and recent executions succeed",async()=>{
   const rows=await db.query("select jobname,active from cron.job where jobname in ('sportmap-waitlist-sweep','sportmap-due-jobs')",[],{readOnly:true});
   assert.equal(rows.length,2);assert.ok(rows.every(r=>r.active));
   const failures=await db.query("select count(*)::int as count from cron.job_run_details where start_time>now()-interval '10 minutes' and status='failed'",[],{readOnly:true});
   assert.equal(failures[0].count,0);
  });
 }finally{await db.close();}
 for(const [name,reason] of [
  ["Fresh hosted Gmail OTP delivery","Not resent during automated run; earlier manual delivery evidence is separate."],
  ["Physical iOS/Android device","Only emulated mobile browsers are available."],
  ["Hosted destructive timing, moderation and duplicate-job races","Run on isolated local backend; no global clock, Cron or real tester data changes on shared staging."]
 ])manifest.results.push({name,environment:"hosted",status:"BLOCKED",reason});
 await saveManifest(state);
}
