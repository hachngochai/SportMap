import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { playCell, playCellBounds, playCellCenter } from "../src/modules/players/play-area.ts";

const db = newDatabase();
before(()=>initializeDatabase(db));
after(()=>db.close());
const near = playCell({lng:106.711,lat:10.791});
const far = playCell({lng:106.711,lat:10.711});
async function admin() { await db.exec("reset role"); }
async function actor(id) {
  await db.exec("reset role; set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
}
async function rpc(name,args=[]) {
  return (await db.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as value`,args)).rows[0].value;
}
async function user(cell=near,style="social",level="beginner") {
  const id=randomUUID(); await admin(); await db.query("insert into auth.users(id) values($1)",[id]); await actor(id);
  assert.equal(await rpc("sportmap_save_area_profile",["ho-chi-minh-city",true,"weekend",style,["badminton"],"Private home note","","","{\"badminton\":\""+level+"\"}",cell]),"saved");
  return id;
}
async function profileId(id) { await admin(); return (await db.query("select id from sportmap.player_profiles where user_id=$1",[id])).rows[0].id; }
const scan=(cell=near,level=null,time=null,style=null)=>rpc("sportmap_find_players_in_area",["VN","badminton",cell,1,level,time,style]);

test("sport preferences respect catalog, owner access and anonymous card shape", async () => {
  async function billiards(mode, preference) {
    const id = randomUUID();
    await admin();
    await db.query("insert into auth.users(id) values ($1)", [id]);
    await actor(id);
    const input = ["ho-chi-minh-city", mode, "weekend", "social", ["billiards"], "", "", "", "{}", near];
    assert.equal(await rpc("sportmap_save_discovery_profile_v2", [...input, '{"billiards":"singles"}']), "invalid");
    assert.equal(await rpc("sportmap_save_discovery_profile_v2", [...input, '{"tennis":"singles"}']), "invalid");
    assert.equal(await rpc("sportmap_my_player_details"), null);
    assert.equal(await rpc("sportmap_save_discovery_profile_v2", [...input, JSON.stringify({ billiards: preference })]), "saved");
    assert.deepEqual((await rpc("sportmap_my_player_details")).preferences, { billiards: preference });
    assert.equal(await rpc("sportmap_save_discovery_profile", input), "saved");
    assert.deepEqual((await rpc("sportmap_my_player_details")).preferences, { billiards: preference });
    return id;
  }

  const viewer = await billiards("hidden", "carom-3");
  for (let i = 0; i < 3; i++) await billiards("profile", "pool-8");
  for (let i = 0; i < 3; i++) await billiards("area", "carom-3");
  await billiards("hidden", "carom-free");
  await actor(viewer);
  const scanBilliards = () => rpc("sportmap_find_players_in_area_v2", ["VN", "billiards", near, 1, null, null, null]);
  const result = await scanBilliards();
  assert.equal(result.status, "ok");
  assert.equal(result.players.length, 6);
  assert.deepEqual(result.players.filter(card => !card.anonymous).map(card => card.preference), ["pool-8", "pool-8", "pool-8"]);
  for (const card of result.players.filter(card => card.anonymous)) assert.deepEqual(Object.keys(card).sort(), ["anonymous", "id"]);
  assert.equal(result.players.filter(card => card.anonymous).length, 3);
  assert.ok(result.expiresAt <= Date.now() + 20001);
  assert.deepEqual((await rpc("sportmap_my_player_details")).preferences, {billiards:"carom-3"});
  await assert.rejects(db.query("select preference from sportmap.player_sports"), /permission denied/);
  await admin(); await db.exec("set role anon");
  await assert.rejects(scanBilliards(), /permission denied/);
  await admin();
});

// Test the cell contract in JS against independent DB geometry, including boundary cases.
test("play areas use a fixed coarse grid with matching SQL bounds",async()=>{
  for(const point of [{lng:106.719,lat:10.785},{lng:-179.999,lat:-84.999},{lng:179.999,lat:84.999},{lng:106.72,lat:10.8}]) {
    const cell=playCell(point), bounds=playCellBounds(cell);
    assert.ok(bounds && playCellCenter(cell));
    await admin();
    const row=(await db.query("select extensions.st_xmin(a) as west,extensions.st_xmax(a) as east,extensions.st_ymin(a) as south,extensions.st_ymax(a) as north from (select sportmap.play_cell_bounds($1) a) t",[cell])).rows[0];
    for(const key of Object.keys(bounds)) assert.ok(Math.abs(row[key]-bounds[key])<1e-10);
  }
  for(const cell of ["v1:18000:1","v1:1:8500","v1:01:2","v2:1:2","v1:-1:2","garbage",null]) {
    assert.equal(playCellBounds(cell),null); await admin();
    assert.equal((await db.query("select sportmap.play_cell_bounds($1) as area",[cell])).rows[0].area,null);
  }
  assert.equal(playCell({lng:NaN,lat:10}),null);
  assert.equal(playCell({lng:180,lat:10}),null);
});

test("same city does not make distant profiles nearby; filters and blocks keep the per-cell threshold",async()=>{
  const viewer=await user();
  const locals=[]; // DB fixture intentionally uses one connection.
  for(let n=0;n<3;n++) locals.push(await user());
  const distant=[]; for(let n=0;n<3;n++) distant.push(await user(far));
  const localIds=[]; for(const id of locals) localIds.push(await profileId(id));
  const distantIds=[]; for(const id of distant) distantIds.push(await profileId(id));
  await actor(viewer);
  const result=await scan();
  assert.equal(result.status,"ok");
  assert.deepEqual(new Set(result.players.map(p=>p.id)),new Set(localIds));
  assert.ok(result.expiresAt>Date.now() && result.expiresAt<=Date.now()+20_001);
  const exposed=JSON.stringify(result.players);
  for(const secret of [...locals,...distant,"Private home note","play_cell","latitude","longitude","distance",near]) assert.ok(!exposed.includes(secret));
  assert.deepEqual((await scan(near,"intermediate")).players,[]);
  assert.deepEqual((await scan(near,null,"weekday-evening")).players,[]);
  assert.equal((await scan(near,"beginner","weekend","social")).players.length,3);
  await admin(); await db.query("update sportmap.player_profiles set play_style='practice' where user_id=$1",[locals[0]]);
  await actor(viewer); assert.deepEqual((await scan(near,null,null,"social")).players,[]);
  await admin(); await db.query("update sportmap.player_profiles set play_style='social' where user_id=$1",[locals[0]]);
  await actor(viewer); await scan();
  assert.equal(await rpc("sportmap_invite_player",[localIds[0],"badminton"]),"sent");
  const invite=(await db.query("select id from public.sportmap_my_player_invites()")).rows[0].id;
  assert.equal(await rpc("sportmap_answer_player_invite",[invite,"blocked"]),"saved");
  assert.deepEqual((await scan()).players,[],"blocked viewers cannot use blocked profiles to reach k");
  assert.equal((await scan(far)).players.length,3);
  assert.ok((await scan(far)).players.every(p=>distantIds.includes(p.id)));
});

test("legacy profiles need an explicit area; area saves are atomic and hiding preserves accepted chat",async()=>{
  await admin();
  const legacy=randomUUID(); await db.query("insert into auth.users(id) values($1)",[legacy]); await actor(legacy);
  assert.equal(await rpc("sportmap_save_player_profile",["ho-chi-minh-city",true,"weekend","social",["badminton"],"Private note"]),"saved");
  assert.equal(await rpc("sportmap_my_play_area"),null);
  const legacyProfile=await profileId(legacy);
  const viewer=await user(); const members=[]; for(let n=0;n<3;n++)members.push(await user());
  const target=await profileId(members[0]); await actor(viewer);
  assert.equal(await rpc("sportmap_invite_player",[target,"badminton"]),"unavailable","cannot guess IDs without discovery");
  assert.ok(!(await scan()).players.some(p=>p.id===legacyProfile));
  assert.equal(await rpc("sportmap_invite_player",[target,"badminton"]),"sent");
  const invites=(await db.query("select id from public.sportmap_my_player_invites()")).rows;
  const invite=invites[0].id;
  await actor(members[0]); assert.equal(await rpc("sportmap_answer_player_invite",[invite,"accepted"]),"saved");
  const previous=await rpc("sportmap_my_player_details");
  assert.equal(await rpc("sportmap_save_area_profile",["ho-chi-minh-city",true,"weekend","social",["badminton"],"Changed","Changed","","{}",playCell({lng:105.82,lat:21.03})]),"invalid");
  assert.deepEqual(await rpc("sportmap_my_player_details"),previous);
  assert.equal(await rpc("sportmap_save_area_profile",["ho-chi-minh-city",true,"weekend","social",["badminton"],"","","","{}",null]),"invalid");
  assert.equal(await rpc("sportmap_save_area_profile",["ho-chi-minh-city",false,"weekend","social",["badminton"],"","","","{}",near]),"saved");
  assert.equal(await rpc("sportmap_send_player_message",[invite,"Accepted chat survives hiding",randomUUID()]),"saved");
  await actor(viewer);
  assert.ok(!(await scan()).players.some(p=>p.id===target));
  assert.equal(await rpc("sportmap_invite_player",[target,"badminton"]),"unavailable");
  assert.ok((await rpc("sportmap_player_thread",[invite])).messages.length===1);
  await assert.rejects(db.query("select * from sportmap.player_discovery_grants"),/permission denied/);
  await assert.rejects(db.query("select * from sportmap.player_profiles"),/permission denied/);
  await admin(); await db.exec("set role anon");
  await assert.rejects(db.query("select public.sportmap_find_players_in_area('VN','badminton',$1,1)",[near]),/permission denied/);
});

test("search expiry, micro-pan normalization and bounded scan counters are enforced at DB",async()=>{
  const viewer=await user(); const targets=[]; for(let n=0;n<3;n++) targets.push(await user());
  const target=await profileId(targets[0]); await actor(viewer); await scan();
  await admin(); await db.query("update sportmap.player_discovery_grants set expires_at=now()-interval '1 second' where viewer_id=$1",[viewer]);
  await actor(viewer); assert.equal(await rpc("sportmap_invite_player",[target,"badminton"]),"unavailable");
  for(const lng of [106.7101,106.7102]) assert.equal((await rpc("sportmap_find_players",["VN","badminton",lng,10.791,1])).status,"ok");
  await admin();
  let limits=(await db.query("select area_changes,last_area_hash from sportmap.player_search_limits where user_id=$1",[viewer])).rows[0];
  assert.equal(limits.area_changes,1);
  assert.ok(!limits.last_area_hash.includes(near));
  await actor(viewer);
  for(let n=3;n<12;n++)assert.equal((await scan()).status,"ok");
  assert.equal((await scan()).status,"limited");
  await admin(); await db.query("update sportmap.player_search_limits set minute_bucket=now()-interval '2 minutes',hour_uses=60 where user_id=$1",[viewer]);
  await actor(viewer); assert.equal((await scan()).status,"limited");
  await admin(); await db.query("update sportmap.player_search_limits set hour_uses=0,uses=0,area_changes=8 where user_id=$1",[viewer]);
  await actor(viewer); assert.equal((await scan(far)).status,"limited");
  assert.equal((await scan()).status,"ok","same normalized area can still be refreshed within counters");
});

test("ready radar requires opt-in and enough unblocked peers in the same saved cell", async () => {
  const viewer = await user();
  const peers = [await user(), await user(), await user()];
  const distant = await user(far);
  const start = (sport = "badminton") => rpc("sportmap_set_ready_radar", ["VN", sport]);
  const own = () => rpc("sportmap_my_ready_radar", ["VN"]);
  const check = () => rpc("sportmap_scan_ready_radar", ["VN"]);
  const nextScan = async () => {
    await admin();
    await db.query("update sportmap.ready_radar set next_scan_at=now() where user_id=$1", [viewer]);
    await actor(viewer);
    return check();
  };
  await actor(viewer);
  assert.equal((await own()).sport, null);
  assert.equal((await check()).status, "unavailable");
  assert.equal(await start("football"), "unavailable");
  assert.equal(await start(), "saved");
  const snapshot = await own();
  assert.equal(snapshot.sport, "badminton");
  assert.ok(snapshot.expiresAt > Date.now() + 1190000 && snapshot.expiresAt <= Date.now() + 1200001);
  assert.equal(await start(), "limited");
  assert.equal((await own()).expiresAt, snapshot.expiresAt);
  for (const id of [peers[0], peers[1], distant]) {
    await actor(id);
    assert.equal(await start(), "saved");
  }
  await actor(viewer);
  assert.equal((await check()).hasGroup, false);
  assert.equal((await check()).status, "limited");
  await actor(peers[2]);
  assert.equal(await start(), "saved");
  const enough = await nextScan();
  assert.deepEqual(Object.keys(enough).sort(), ["expiresAt", "hasGroup", "status"]);
  assert.equal(enough.hasGroup, true);
  assert.ok(enough.expiresAt <= Date.now() + 20000);
  await admin();
  await db.query("insert into sportmap.player_invites(sender_id,recipient_id,sport_id,status) values($1,$2,'badminton','blocked')", [peers[0], viewer]);
  assert.equal((await nextScan()).hasGroup, false);
  await actor(viewer);
  assert.equal(await start(null), "saved");
  assert.equal((await own()).sport, null);
  assert.equal(await start(), "limited", "a stopped window cannot be restarted to probe another group");
  assert.equal((await check()).status, "unavailable");
  await assert.rejects(db.query("select * from sportmap.ready_radar"), /permission denied/);
});

test("ready radar ends on privacy or sport changes and expired rows are removed by the worker", async () => {
  const viewer = await user();
  const start = () => rpc("sportmap_set_ready_radar", ["VN", "badminton"]);
  const own = () => rpc("sportmap_my_ready_radar", ["VN"]);
  const expire = async () => {
    await admin();
    await db.query("update sportmap.ready_radar set expires_at=now()-interval '1 second' where user_id=$1", [viewer]);
    await actor(viewer);
  };
  assert.equal(await start(), "saved");
  await admin();
  await db.query("update sportmap.player_profiles set visible=false where user_id=$1", [viewer]);
  await actor(viewer);
  assert.deepEqual(await own(), { eligible: false, sport: null, expiresAt: (await own()).expiresAt });
  assert.equal(await start(), "unavailable");
  await admin();
  await db.query("update sportmap.player_profiles set visible=true where user_id=$1", [viewer]);
  await actor(viewer);
  assert.equal(await start(), "limited");
  await expire();
  assert.equal((await own()).sport, null);
  assert.equal((await rpc("sportmap_scan_ready_radar", ["VN"])).status, "unavailable");
  assert.equal(await start(), "saved");
  await admin();
  await db.query("update sportmap.player_profiles set play_cell=$2 where user_id=$1", [viewer, far]);
  await actor(viewer);
  assert.equal((await own()).sport, null);
  await expire();
  assert.equal(await start(), "saved");
  await admin();
  await db.query("delete from sportmap.player_sports where user_id=$1 and sport_id='badminton'", [viewer]);
  await actor(viewer);
  assert.equal((await own()).sport, null);
  await expire();
  await admin();
  await db.exec("set role sportmap_jobs");
  await rpc("sportmap_process_due_jobs");
  await admin();
  assert.equal((await db.query("select count(*)::int as count from sportmap.ready_radar where user_id=$1", [viewer])).rows[0].count, 0);
  await db.exec("set role anon");
  await assert.rejects(rpc("sportmap_scan_ready_radar", ["VN"]), /permission denied/);
  await admin();
});

test("anonymous discovery hides private fields and uses viewer-bound tokens until both people agree", async () => {
  const cell = playCell({lng:106.65,lat:10.72});
  const viewer = await user(cell);
  const target = await user(cell);
  const other = await user(cell);
  const third = await user(cell);
  const id = await profileId(target);
  const save = (mode) => rpc("sportmap_save_discovery_profile", [
    "ho-chi-minh-city",mode,"weekend","social",["badminton"],"Private location note",
    "Biệt danh riêng","Giới thiệu riêng",'{"badminton":"beginner"}',cell
  ]);

  await actor(viewer);
  assert.ok((await scan(cell)).players.some(card => card.id === id));
  await actor(target);
  assert.equal(await rpc("sportmap_my_discovery_mode"), "profile", "legacy opt-in retains the existing disclosure");
  assert.equal(await save("invalid"), "invalid");
  assert.equal(await save("area"), "saved");
  assert.equal(await rpc("sportmap_my_discovery_mode"), "area");
  await actor(viewer);
  assert.equal(await rpc("sportmap_invite_player", [id,"badminton"]), "unavailable");
  assert.equal(await rpc("sportmap_report_content", ["profile",id,"other"]), "unavailable");
  assert.deepEqual((await scan(cell)).players, [], "public and anonymous profiles have separate thresholds");
  for (const peer of [other,third]) {
    await actor(peer);
    assert.equal(await save("area"), "saved");
  }
  async function scanForTarget() {
    await actor(viewer);
    const result = await scan(cell);
    assert.equal(result.players.length, 3);
    await admin();
    const token = (await db.query("select invite_token from sportmap.player_discovery_grants where viewer_id=$1 and target_id=$2", [viewer,target])).rows[0].invite_token;
    await actor(viewer);
    return result.players.find(card => card.id === token);
  }
  const first = await scanForTarget();
  assert.ok(first && first.id !== id);
  assert.deepEqual(Object.keys(first).sort(), ["anonymous","id"]);
  assert.ok((await scan(cell,"beginner")).players.every(card => !card.anonymous));
  const second = await scanForTarget();
  assert.ok(second && second.id !== first.id);
  await actor(other);
  assert.equal(await rpc("sportmap_invite_player", [second.id,"badminton"]), "unavailable");
  await actor(viewer);
  assert.equal(await rpc("sportmap_invite_player", [first.id,"badminton"]), "unavailable");
  await admin();
  await db.query("update sportmap.player_discovery_grants set expires_at=now()-interval '1 second' where invite_token=$1", [second.id]);
  await actor(viewer);
  assert.equal(await rpc("sportmap_invite_player", [second.id,"badminton"]), "unavailable");
  const fresh = await scanForTarget();
  assert.equal(await rpc("sportmap_invite_player", [fresh.id,"badminton"]), "sent");
  assert.equal(await rpc("sportmap_invite_player", [fresh.id,"badminton"]), "unavailable", "token is consumed");
  const invite = (await db.query("select * from public.sportmap_my_player_invites()")).rows[0];
  assert.equal(invite.alias,"Bạn chơi ẩn danh");
  assert.equal(await rpc("sportmap_player_thread", [invite.id]), null);
  assert.ok((await scan(cell)).players.every(card => !card.anonymous));
  await actor(target);
  assert.equal(await rpc("sportmap_answer_player_invite", [invite.id,"accepted"]), "saved");
  assert.equal(await save("hidden"), "saved");
  assert.equal(await rpc("sportmap_my_discovery_mode"), "hidden");
  await actor(viewer);
  assert.equal((await rpc("sportmap_player_thread",[invite.id])).alias,"Biệt danh riêng");
  assert.ok((await scan(cell)).players.every(card => card.id !== id && !card.anonymous));
});
