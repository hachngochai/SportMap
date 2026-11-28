import path from "node:path";
import {load,qaRoot,readJson,privateJson,actorSession,delay,saveManifest,safeFailure} from "./lib.mjs";
export async function prepareSessions(){
 const state=await load(), {config,manifest}=state;
 const pace=config.target==="hosted"?12000:25;
 const throttle=path.join(qaRoot,config.target,"bootstrap-throttle.json");
 let next=(await readJson(throttle).catch(()=>({next:0}))).next;
 let ready=0,created=0;
 for(let i=0;i<manifest.actors.length;i++){
  if(manifest.deletedActors.includes(manifest.actors[i].logicalId))continue;
  try{
   const actor=await actorSession(state,i,{existingOnly:true});
   if(actor){ready++;continue;}
  }catch(error){
   if(!/Saved session identity mismatch/.test(error.message))throw error;
  }
  const wait=Math.max(0,next-Date.now());
  if(wait)await delay(wait);
  try{
   await actorSession(state,i,{fresh:true});ready++;created++;
   next=Date.now()+pace;await privateJson(throttle,{next});
   manifest.sessionBootstrap={status:"running",ready,created,paceMs:pace,at:new Date().toISOString()};
   await saveManifest(state);
   console.log("Prepared "+ready+"/"+manifest.actors.length+" distinct sessions.");
  }catch(error){
   if (error.code === "QA_BLOCKED") await privateJson(throttle, {next: Date.now()+300000});
   manifest.sessionBootstrap={status:"BLOCKED",ready,created,paceMs:pace,error:safeFailure(error),at:new Date().toISOString()};
   await saveManifest(state);throw error;
  }
 }
 manifest.sessionBootstrap={status:"complete",ready,created,paceMs:pace,at:new Date().toISOString()};
 await saveManifest(state);
 console.log("All "+ready+" sessions ready; no email messages were sent.");
}
