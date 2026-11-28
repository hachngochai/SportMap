import assert from "node:assert/strict";
import path from "node:path";
import { request } from "@playwright/test";
import { load, sdk, actorSession, browserState, saveManifest, delay, privateJson, qaRoot, rpc } from "./lib.mjs";
const quantile = (values, q) => values.length ? [...values].sort((a,b)=>a-b)[Math.ceil(q*values.length)-1] : null;
export async function runLoad() {
  const state=await load(), {config,manifest}=state;
  const hosted=config.target==="hosted";
  const quota=config.quota;
  const full= !hosted || (quota?.verified && Date.now()-Date.parse(quota.at)<3600000
    && quota.workersRemaining>2000 && quota.hyperdriveRemaining>8000 && quota.supabaseEgressRemainingBytes>100000000);
  const stages=full?[1,5,10,25,50,100]:[1,5];
  const maxRequests=hosted?(full?Math.min(1000,Math.floor(quota.workersRemaining*.05),Math.floor(quota.hyperdriveRemaining*.05/4)):100):1500;
  const maxMs=full?15*60000:60000;
  const admin=sdk(config,config.adminKey);
  // A deleted test actor is replaced through Auth Admin, never by reusing a revoked session.
  for(const id of [...manifest.deletedActors]) {
    const actor=manifest.actors.find(a=>a.logicalId===id);
    manifest.retiredActors ??=[];
    manifest.retiredActors.push({logicalId:actor.logicalId,uuid:actor.uuid,deleted:true});
    const made=await admin.auth.admin.createUser({email:actor.email,email_confirm:true,app_metadata:{qa_owner:manifest.owner,qa_run:manifest.runId,qa_actor:actor.logicalId}});
    if(made.error) throw new Error("Load replacement actor creation failed.");
    actor.uuid=made.data.user.id;
    manifest.deletedActors=manifest.deletedActors.filter(value=>value!==id);
    await saveManifest(state);
  }
  const contexts=[], actors=[];
  try {
    for(let i=0;i<100;i++) {
      const actor=await actorSession(state,i,{fresh:!hosted,existingOnly:hosted});
      if(!actor) throw new Error("Prepare all hosted sessions before load; no Auth bootstrap during load.");
      actors.push(actor);
      contexts.push(await request.newContext({baseURL:config.origin,storageState:await browserState(state,actor),maxRedirects:0,timeout:10000}));
      if(hosted) await delay(150);
    }
    const result={at:new Date().toISOString(),target:config.target,runId:manifest.runId,actorCount:100,
      accessIdentities:hosted?1:0,budget:{maxRequests,maxMs,pacingMs:[10000,12000],quota:quota??null},
      stages:[],stop:null,requests:0,errors:0,status429:0,statusCounts:{},failures:[],peakInFlight:0,peakActiveActors:0};
    const started=Date.now();let inFlight=0;
    for(const users of stages) {
      if(result.stop) break;
      const stage={users,requests:0,errors:0,status429:0,latencies:[],httpLatencies:[],actors:new Set(),startedAt:new Date().toISOString()};
      for(let round=0;round<2&&!result.stop;round++) {
        await Promise.all(Array.from({length:users},async(_,i)=>{
          await delay((i*173)%1100);
          if(result.stop || result.requests>=maxRequests || Date.now()-started>maxMs) {result.stop??="request/time budget";return;}
          result.requests++;stage.requests++;stage.actors.add(i);inFlight++;
          result.peakInFlight=Math.max(result.peakInFlight,inFlight);
          const t=performance.now();
          try {
            const route=round===0?"/my-games":"/notifications";
            const response=await contexts[i].get(route);
            const body=await response.text();
            stage.httpLatencies.push(Math.round(performance.now()-t));
            result.statusCounts[response.status()] = (result.statusCounts[response.status()] ?? 0) + 1;
            if(response.status() >= 400) result.failures.push({actorIndex:i,round,httpStatus:response.status(),ray:response.headers()["cf-ray"] ?? null,cloudflareError:body.match(/error(?: code)?[: ]+(1\\d{3})/i)?.[1] ?? null});
            if(response.status()===429) {stage.status429++;result.status429++;result.stop="429 protection reached";}
            assert.equal(response.status(),200);
            assert.ok(body.includes("SportMap")&&!body.includes("cloudflareaccess.com"));
            // Semantic authenticated oracle; each VU has its own actual Auth session.
            const prefs=await rpc(actors[i],"sportmap_my_notification_preferences");
            assert.equal(typeof prefs.reminders,"boolean");
          } catch(error) {
            stage.errors++;result.errors++;
            result.stop??="HTTP/auth/business assertion failed";
          } finally {stage.latencies.push(Math.round(performance.now()-t));inFlight--;}
        }));
        if(round===0&&!result.stop) await delay(10000);
      }
      stage.elapsedMs=Date.parse(new Date().toISOString())-Date.parse(stage.startedAt);
      stage.httpP95=quantile(stage.httpLatencies,.95);
      stage.p50=quantile(stage.latencies,.5);stage.p95=quantile(stage.latencies,.95);stage.p99=quantile(stage.latencies,.99);
      stage.activeActors=stage.actors.size;delete stage.actors;
      result.peakActiveActors=Math.max(result.peakActiveActors,stage.activeActors);
      if(stage.latencies.length>=10&&stage.p95>5000) result.stop??="p95 exceeded fixed 5000ms threshold";
      result.stages.push(stage);
      result.elapsedMs=Date.now()-started;
      result.errorRate=result.errors/result.requests;
      await privateJson(path.join(qaRoot,config.target,"load.json"),result);
      console.log(JSON.stringify({target:config.target,users,requests:stage.requests,activeActors:stage.activeActors,p95:stage.p95,errors:stage.errors,stop:result.stop}));
    }
    result.status=result.stop?"FAIL":full?"PASS":"BLOCKED";
    if(!full&&!result.stop) result.stop="Higher stages blocked: complete fresh quota evidence unavailable.";
    manifest.counts.peakConcurrentUsers=result.peakActiveActors;
    manifest.results.push({name:"Paced staged authenticated HTTP/API load",environment:config.target,status:result.status,peakUsers:result.peakActiveActors,reason:result.stop});
    await privateJson(path.join(qaRoot,config.target,"load.json"),result);
    await saveManifest(state);
    if(result.status==="FAIL") process.exitCode=1;
  } finally {await Promise.all(contexts.map(c=>c.dispose()));}
}
