import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {load,sdk,actorSession,database,rpc,saveManifest,delay,safeFailure} from "./lib.mjs";
import {cleanup} from "./cleanup.mjs";
export async function hostedWorkflow(){
 const state=await load(),{config,manifest}=state;
 if(config.target!=="hosted"||manifest.cleanup.status!=="complete")throw new Error("Run only after the main hosted run is clean.");
 const originalCount=manifest.actors.length, admin=sdk(config,config.adminKey), db=database(config);
 const humanQuery="select count(*)::int as count,md5(coalesce(string_agg(id::text,',' order by id),'')) as fingerprint from auth.users where coalesce(raw_app_meta_data->>'qa_owner','')<>'sportmap-qa-v1'";
 const before=(await db.query(humanQuery,[],{readOnly:true}))[0];
 manifest.cleanup={status:"pending"};manifest.supplementalWorkflow={actors:0,results:[],at:new Date().toISOString()};
 await saveManifest(state);
 async function check(name,fn){
  let result;
  try{await fn();result={name,environment:"hosted",status:"PASS",phase:"supplemental-hosted-workflow"};console.log("PASS "+name);}
  catch(error){result={name,environment:"hosted",status:error.code==="QA_BLOCKED"?"BLOCKED":"FAIL",error:safeFailure(error),phase:"supplemental-hosted-workflow"};console.log(result.status+" "+name+": "+safeFailure(error).message);process.exitCode=1;}
  const index=manifest.results.findIndex(r=>r.name===name&&r.status==="BLOCKED");
  if(index>=0)manifest.results[index]=result;else manifest.results.push(result);
  manifest.supplementalWorkflow.results.push(result);await saveManifest(state);
 }
 try{
  const actors=[];
  for(let n=0;n<4;n++){
   const logicalId="U"+String(originalCount+n+1).padStart(3,"0"), email="e2e-"+manifest.runId+"-"+logicalId.toLowerCase()+"@sportmap.test";
   const record={logicalId,email,nickname:"QA bổ sung "+n,mode:"stealth",cohort:"supplemental",uuid:null};
   manifest.actors.push(record);await saveManifest(state);
   const made=await admin.auth.admin.createUser({email,email_confirm:true,app_metadata:{qa_owner:manifest.owner,qa_run:manifest.runId,qa_actor:logicalId}});
   if(made.error)throw new Error("Supplemental synthetic user creation failed.");
   record.uuid=made.data.user.id;manifest.counts.seededActors++;await saveManifest(state);
   actors.push(await actorSession(state,originalCount+n,{fresh:true}));
   manifest.counts.authenticatedActors++;manifest.counts.exercisedActors++;
   manifest.supplementalWorkflow.actors++;await saveManifest(state);
   await delay(12000);
  }
  const [host,a,b,outsider]=actors;
  async function create(slots){
   const requestId=randomUUID(),id="game-"+requestId;
   manifest.games.push({id,host:host.actor.uuid,initialSlots:slots,kind:"supplemental"});await saveManifest(state);
   assert.equal(await rpc(host,"sportmap_create_game",{request_id:requestId,target_sport_id:"badminton",target_venue_id:manifest.catalog.venue,
    local_start:new Date(Date.now()+15*3600000).toISOString().slice(0,16),slots,game_level:"intermediate",game_choices:{},game_description:"QA bổ sung "+manifest.runId}),"created");
   return{id,initialSlots:slots};
  }
  const slot=(who,name,game,extra={})=>rpc(who,name,{target_game_id:game.id,expected_revision:0,...extra});
  async function invariant(game){
   const [row]=await db.query("select open_slots::int,(select count(*)::int from sportmap.participations p where p.game_id=g.id and p.status in ('confirmed','offered','needs_reconfirmation')) as held from sportmap.games g where id=$1",[game.id],{readOnly:true});
   assert.ok(row.open_slots>=0);assert.equal(row.open_slots+row.held,game.initialSlots);
  }
  let race,winner,waiting;
  await check("2 concurrent actors compete for the last slot without overbooking",async()=>{
   race=await create(1);
   assert.deepEqual(await Promise.all([slot(a,"sportmap_request_slot",race),slot(b,"sportmap_request_slot",race)]),["pending","pending"]);
   const decisions=await Promise.all([a,b].map(who=>slot(host,"sportmap_decide_slot",race,{target_player_id:who.actor.uuid,approve:true})));
   assert.equal(decisions.filter(s=>s==="confirmed").length,1);assert.ok(decisions.every(s=>["confirmed","full"].includes(s)));
   winner=decisions[0]==="confirmed"?a:b;await invariant(race);
  });
  await check("Duplicate withdrawal releases a confirmed slot once",async()=>{
   assert.ok(winner);
   assert.deepEqual(await Promise.all([slot(winner,"sportmap_withdraw_slot",race),slot(winner,"sportmap_withdraw_slot",race)]),["withdrawn","withdrawn"]);
   await invariant(race);
  });
  await check("Waitlist offer holds once and duplicate claim keeps capacity consistent",async()=>{
   waiting=await create(1);
   assert.equal(await slot(a,"sportmap_request_slot",waiting),"pending");
   assert.equal(await slot(host,"sportmap_decide_slot",waiting,{target_player_id:a.actor.uuid,approve:true}),"confirmed");
   assert.equal(await slot(b,"sportmap_request_slot",waiting),"waitlisted");
   assert.equal(await slot(b,"sportmap_request_slot",waiting),"waitlisted");
   assert.equal(await slot(a,"sportmap_withdraw_slot",waiting),"withdrawn");await invariant(waiting);
   assert.equal(await slot(b,"sportmap_claim_waitlist",waiting),"confirmed");
   assert.equal(await slot(b,"sportmap_claim_waitlist",waiting),"confirmed");await invariant(waiting);
  });
  await check("Reschedule rejects old forms and chat reopens only after reconfirmation",async()=>{
   assert.ok(waiting);
   assert.equal(await rpc(host,"sportmap_reschedule_game",{target_game_id:waiting.id,expected_revision:0,target_venue_id:manifest.catalog.venue,local_start:new Date(Date.now()+19*3600000).toISOString().slice(0,16)}),"rescheduled");
   assert.equal(await slot(outsider,"sportmap_request_slot",waiting),"stale");
   assert.equal(await rpc(b,"sportmap_can_use_game_chat",{target_game_id:waiting.id}),false);
   assert.equal(await rpc(b,"sportmap_reconfirm_slot",{target_game_id:waiting.id,expected_revision:1}),"confirmed");
   assert.equal(await rpc(b,"sportmap_reconfirm_slot",{target_game_id:waiting.id,expected_revision:1}),"confirmed");
   assert.equal(await rpc(b,"sportmap_can_use_game_chat",{target_game_id:waiting.id}),true);await invariant(waiting);
   assert.equal(await rpc(outsider,"sportmap_cancel_game",{target_game_id:waiting.id,reason:"weather"}),"forbidden");
   assert.equal(await rpc(host,"sportmap_cancel_game",{target_game_id:waiting.id,reason:"weather"}),"cancelled");
  });
 }finally{
  await db.close();await saveManifest(state);await cleanup();
  const verifyDb=database(config);
  try{assert.deepEqual((await verifyDb.query(humanQuery,[],{readOnly:true}))[0],before);}
  finally{await verifyDb.close();}
 }
}
