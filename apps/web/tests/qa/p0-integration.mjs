import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { load, database, actorSession, rpc, saveManifest, safeFailure } from "./lib.mjs";

const state = await load();
assert.equal(state.config.target, "local", "P0 integration refuses hosted targets");
const db = database(state.config);
const sessions = new Map();
async function actor(index) {
  if (!sessions.has(index)) sessions.set(index, await actorSession(state,index));
  return sessions.get(index);
}
const results = [];
async function check(name, fn) {
  try { await fn(); results.push({name,status:"PASS"}); console.log("PASS " + name); }
  catch(error) { results.push({name,status:"FAIL",error:safeFailure(error)}); process.exitCode=1; console.log("FAIL " + name + ": " + safeFailure(error).message); }
  state.manifest.p0Integration = results; await saveManifest(state);
}
async function fixture() {
  const owner = await actor(90), request=randomUUID(), id="game-"+request;
  state.manifest.games.push({id,host:owner.actor.uuid,initialSlots:2,kind:"p0-pair-race"}); await saveManifest(state);
  assert.equal(await rpc(owner,"sportmap_create_game",{request_id:request,target_sport_id:"badminton",target_venue_id:state.manifest.catalog.venue,local_start:new Date(Date.now()+15*3600000).toISOString().slice(0,16),slots:2,game_level:"intermediate",game_choices:{format:"doubles"},game_description:"P0 isolated pair QA"}),"created");
  const slot=(a,name)=>rpc(a,name,{target_game_id:id,expected_revision:0});
  const change=(a,operation,target,revision=0)=>rpc(a,"sportmap_change_game_pair",{target_game_id:id,expected_revision:revision,operation,target_id:target});
  async function pair(aIndex,bIndex) {
    const a=await actor(aIndex),b=await actor(bIndex);
    let [connection]=await db.query("select id from sportmap.player_invites where least(sender_id,recipient_id)=least($1::uuid,$2::uuid) and greatest(sender_id,recipient_id)=greatest($1::uuid,$2::uuid)",[a.actor.uuid,b.actor.uuid]);
    if (connection) await db.query("update sportmap.player_invites set status='accepted' where id=$1",[connection.id]);
    else { connection={id:randomUUID()}; await db.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status) values($1,$2,$3,'badminton','accepted')",[connection.id,a.actor.uuid,b.actor.uuid]); }
    assert.equal(await change(a,"invite",connection.id),"invited");
    const request=(await rpc(a,"sportmap_my_game_pairs_v2")).find(row=>row.game_id===id);
    assert.ok(request);
    assert.equal(await change(b,"accept",request.id),"pending");
    return {a,b,id:request.id};
  }
  async function invariant() {
    const [row]=await db.query(`select open_slots,
      (select count(*)::int from sportmap.participations where game_id=$1 and status in ('confirmed','offered','needs_reconfirmation')) as held,
      (select count(*)::int from sportmap.game_pair_requests where game_id=$1 and status='offered') as pair_holds
      from sportmap.games where id=$1`,[id]);
    assert.ok(row.open_slots>=0); assert.equal(row.open_slots+row.held+2*row.pair_holds,2); return row;
  }
  return {id,owner,slot,change,pair,invariant};
}
try {
  await check("Real Auth/PG: concurrent release offers one pair, duplicate claims confirm exactly two seats",async()=>{
    const f=await fixture();
    const holders=await Promise.all([actor(41),actor(42)]);
    for(const holder of holders) {
      assert.equal(await f.slot(holder,"sportmap_request_slot"),"pending");
      assert.equal(await rpc(f.owner,"sportmap_decide_slot",{target_game_id:f.id,expected_revision:0,target_player_id:holder.actor.uuid,approve:true}),"confirmed");
    }
    const pair=await f.pair(43,44);
    assert.equal(await f.change(f.owner,"queue",pair.id),"queued");
    await Promise.all(holders.map(a=>f.slot(a,"sportmap_withdraw_slot")));
    assert.equal((await f.invariant()).pair_holds,1);
    const claims=await Promise.all([f.change(pair.a,"confirm",pair.id),f.change(pair.b,"confirm",pair.id),f.change(pair.a,"confirm",pair.id)]);
    assert.ok(claims.every(value=>["pair_confirmed_waiting","approved"].includes(value)));
    assert.equal((await f.invariant()).held,2);
    assert.equal((await f.invariant()).pair_holds,0);
  });
  await check("Real Auth/PG: half-confirmed pair has no chat; expiry versus parallel retries refunds once",async()=>{
    const f=await fixture(), pair=await f.pair(45,46);
    assert.equal(await f.change(f.owner,"queue",pair.id),"offered");
    assert.equal(await f.change(pair.a,"confirm",pair.id),"pair_confirmed_waiting");
    assert.equal(await rpc(pair.a,"sportmap_can_use_game_chat",{target_game_id:f.id}),false);
    assert.equal(await f.change(await actor(47),"confirm",pair.id),"forbidden");
    await db.query("update sportmap.game_pair_requests set expires_at=now()-interval '1 second' where id=$1",[pair.id]);
    await Promise.all([f.change(pair.b,"confirm",pair.id),f.change(pair.b,"confirm",pair.id),db.query("select sportmap.advance_waitlist($1)",[f.id]),db.query("select sportmap.advance_waitlist($1)",[f.id])]);
    assert.equal((await f.invariant()).open_slots,2);
    assert.equal((await f.invariant()).held,0);
    assert.equal((await db.query("select status from sportmap.game_pair_requests where id=$1",[pair.id]))[0].status,"expired");
  });
  await check("Real Auth/PG: reschedule racing pair confirmation preserves capacity and rejects stale retry",async()=>{
    const f=await fixture(),pair=await f.pair(48,49);
    assert.equal(await f.change(f.owner,"queue",pair.id),"offered");
    await Promise.all([f.change(pair.a,"confirm",pair.id),rpc(f.owner,"sportmap_reschedule_game",{target_game_id:f.id,expected_revision:0,target_venue_id:state.manifest.catalog.venue,local_start:new Date(Date.now()+17*3600000).toISOString().slice(0,16)})]);
    assert.equal(await f.change(pair.b,"confirm",pair.id),"stale");
    assert.equal((await f.invariant()).open_slots,2);
  });
} finally { await db.close(); }
