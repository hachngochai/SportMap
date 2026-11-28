import fs from "node:fs/promises";
import path from "node:path";
import {load,qaRoot,privateJson,readJson} from "./lib.mjs";
const esc=s=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll('"',"&quot;");
export async function report(){
 const {config,manifest}=await load(), dir=path.join(qaRoot,config.target);
 const browser=await readJson(path.join(dir,"browser-results.json")).catch(()=>null);
 const loadResult=await readJson(path.join(dir,"load.json")).catch(()=>null);
 const repoChecks=await readJson(path.join(qaRoot,"repo-checks.json")).catch(()=>null);
 const operations=await readJson(path.join(qaRoot,"operations.json")).catch(()=>null);
 const unique = new Map();
 const rawResults=[...manifest.results,...(manifest.p0Integration??[]).map(result=>({...result,environment:config.target}))];
 for (const result of rawResults) {
   const key = result.environment + ":" + result.name;
   if (unique.has(key) && JSON.stringify(unique.get(key)) !== JSON.stringify(result)) throw new Error("Conflicting duplicate scenario results must be archived as attempts before reporting.");
   unique.set(key, result);
 }
 const results=[...unique.values()];
 function walk(suite){
  for(const spec of suite.specs??[])for(const t of spec.tests??[])results.push({
   name:spec.title+" ["+t.projectName+"]",environment:config.target,
   status:t.status==="expected"?"PASS":t.status==="skipped"?"BLOCKED":"FAIL",
   reason:t.results?.find(r=>r.error)?.error?.message
  });
  for(const sub of suite.suites??[])walk(sub);
 }
 for(const suite of browser?.suites??[])walk(suite);
 const output={format:1,at:new Date().toISOString(),target:config.target,origin:config.origin,projectRef:config.projectRef,
  sourceSha:manifest.sourceSha??config.sourceSha,workerVersion:config.workerVersion??null,
  runId:manifest.runId,seed:manifest.seed,t0:manifest.t0,timezone:manifest.timezone,counts:manifest.counts,
  deduplicatedIdenticalResults:rawResults.length-unique.size,cleanup:manifest.cleanup,load:loadResult,repoChecks,operations,results,attempts:manifest.attempts??[],sessionBootstrap:manifest.sessionBootstrap,
  limitations:["Mobile browsers are emulated, not physical devices.","PGlite tests are separate from real Auth/RPC execution.","Synthetic Auth bootstrap does not verify Gmail delivery.","Access, RLS and rate limits stay enabled."]};
 await privateJson(path.join(dir,"report.json"),output);
 const summary=JSON.stringify({repoChecks,operations,earlierAttempts:output.attempts.map(a=>({at:a.at,statuses:a.results.reduce((sum,r)=>(sum[r.status]=(sum[r.status]??0)+1,sum),{})})),counts:output.counts,cleanup:output.cleanup,load:loadResult&&{
  stages:loadResult.stages.map(({latencies,httpLatencies,...stage})=>stage),requests:loadResult.requests,
  errorRate:loadResult.errorRate,peakInFlight:loadResult.peakInFlight,stop:loadResult.stop
 }},null,2);
 const rows=results.map(r=>'<tr><td>'+esc(r.name)+'</td><td class="'+esc(r.status)+'">'+esc(r.status)+'</td><td>'+esc(r.reason??r.error?.message)+'</td></tr>').join("");
 const totals=results.reduce((sum,r)=>(sum[r.status]=(sum[r.status]??0)+1,sum),{});
 const headline="<p><strong>"+(totals.PASS??0)+" PASS · "+(totals.FAIL??0)+" FAIL · "+(totals.BLOCKED??0)+" BLOCKED</strong></p><p>Actor đã thực thi: "+manifest.counts.exercisedActors+" · VU cao nhất: "+manifest.counts.peakConcurrentUsers+" · HTTP tải: "+(loadResult?.requests??"chưa chạy")+" · Cleanup: "+esc(manifest.cleanup.status)+"</p>";
 const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>SportMap QA</title><style>body{font:16px system-ui;max-width:1100px;margin:auto;padding:24px}td,th{padding:10px;border-bottom:1px solid #ddd;text-align:left}.PASS{color:#067647}.FAIL{color:#b42318}.BLOCKED{color:#a15c00}pre{white-space:pre-wrap}table{width:100%}td,p{overflow-wrap:anywhere}td:nth-child(2),th:nth-child(2){white-space:nowrap;overflow-wrap:normal;width:100px}details{margin:20px 0}</style><h1>SportMap QA '+esc(config.target)+'</h1><p>'+esc(config.origin)+' · '+esc(manifest.runId)+'</p><p>App SHA '+esc(output.sourceSha)+' · Worker '+esc(output.workerVersion)+'</p>'+headline+'<details><summary>Số đo chi tiết, phạm vi và lịch sử</summary><pre>'+esc(summary)+'</pre></details><table><tr><th>Scenario</th><th>Status</th><th>Evidence / limit</th></tr>'+rows+'</table><ul>'+output.limitations.map(l=>'<li>'+esc(l)+'</li>').join("")+'</ul>';
 await fs.writeFile(path.join(dir,"report.html"),html);
 const cases=results.map(r=>'<testcase name="'+esc(r.name)+'">'+(r.status==="FAIL"?'<failure message="'+esc(r.reason??r.error?.message)+'"/>':r.status==="BLOCKED"?'<skipped message="'+esc(r.reason)+'"/>':"")+'</testcase>').join("");
 const xml='<?xml version="1.0" encoding="UTF-8"?><testsuite name="SportMap '+config.target+'" tests="'+results.length+'" failures="'+results.filter(r=>r.status==="FAIL").length+'" skipped="'+results.filter(r=>r.status==="BLOCKED").length+'">'+cases+'</testsuite>';
 await fs.writeFile(path.join(dir,"report.xml"),xml);
 console.log(JSON.stringify({target:config.target,results:results.reduce((a,r)=>(a[r.status]=(a[r.status]??0)+1,a),{}),counts:manifest.counts,cleanup:manifest.cleanup.status,report:path.join(dir,"report.html")}));
}
