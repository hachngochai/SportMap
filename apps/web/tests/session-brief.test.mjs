import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import { faker } from "@faker-js/faker";
import { PgDialect } from "drizzle-orm/pg-core";
import { discoverGamesQuery } from "../src/modules/map/discovery-query.ts";
import {randomUUID} from "node:crypto";
import {briefSchema,briefFromForm,paceSeconds} from "../src/modules/games/session-brief.ts";
import {formatCost,briefFacts} from "../src/i18n/session-vi.ts";
import {newDatabase,initializeDatabase} from "./fixtures/db.mjs";
const db=newDatabase();
before(()=>initializeDatabase(db));after(()=>db.close());
test("form and DB agree on valid metadata for nine sports and reject invalid sport, cost, range or arbitrary keys",async()=>{
 const valid=[["badminton",{}],["football",{cost:"free",duration:90}],["basketball",{cost:"shared"}],["tennis",{cost:"estimate",amount:60000,unit:"person",booking:"host-confirmed"}],["pickleball",{dupr_min:3,dupr_max:4}],["billiards",{duration:120}],["swimming",{cost:"unknown",duration:60}],["running",{distance_km:5,pace_min:420,pace_max:540,multiple_paces:true}],["cycling",{distance_km:40,speed_min:20,speed_max:25,regroup:true}]];
 const invalid=[["running",{pace_min:420}],["running",{pace_min:540,pace_max:420}],["running",{speed_min:20,speed_max:25}],["cycling",{pace_min:420,pace_max:540}],["badminton",{dupr_min:3,dupr_max:4}],["pickleball",{dupr_min:4,dupr_max:3}],["pickleball",{dupr_min:3,dupr_max:11}],["running",{booking:"unknown"}],["tennis",{cost:"estimate",amount:50000}],["tennis",{cost:"free",amount:50000,unit:"person"}],["tennis",{cost:"estimate",amount:0,unit:"person"}],["tennis",{cost:"estimate",amount:1.5,unit:"person"}],["swimming",{duration:14}],["running",{distance_km:.4}],["cycling",{speed_min:0,speed_max:25}],["tennis",{booking:"verified"}],["pickleball",{verified:true}],["tennis",{cost:null}],["cycling",{regroup:"true"}]];
 for(const [expected,rows] of [[true,valid],[false,invalid]])for(const [sport,brief] of rows){
  assert.equal(briefSchema(sport).safeParse(brief).success,expected,JSON.stringify([sport,brief]));
  assert.equal((await db.query("select sportmap.valid_session_brief($1,$2::jsonb) as ok",[sport,JSON.stringify(brief)])).rows[0].ok,expected,"DB "+JSON.stringify([sport,brief]));
 }
});
test("pace and cost units remain explicit; missing legacy metadata never means free",()=>{
 assert.equal(paceSeconds("7:30"),450);assert.ok(Number.isNaN(paceSeconds("7:60")));
 assert.equal(formatCost(undefined),"Chưa có thông tin chi phí");assert.equal(formatCost({}),formatCost(undefined));
 assert.equal(formatCost({cost:"free"}),"Miễn phí");assert.match(formatCost({cost:"estimate",amount:60000,unit:"person"}),/60.000.*\/người/);
 assert.deepEqual(briefFacts({pace_min:420,pace_max:540}),["7:00–9:00 phút/km"]);assert.deepEqual(briefFacts({speed_min:20,speed_max:25}),["20–25 km/h"]);
 assert.match(briefFacts({dupr_min:3,dupr_max:4})[0],/tự khai, chưa xác minh/);
 const form=new FormData();form.set("brief-pace_min","7:30");form.set("brief-pace_max","9:00");assert.deepEqual(briefFromForm(form),{pace_min:450,pace_max:540});
 form.append("brief-pace_min","8:00");assert.equal(briefSchema("running").safeParse(briefFromForm(form)).success,false);
});
async function as(id){await db.exec("reset role;set role authenticated");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);}
async function rpc(name,args){return(await db.query("select public."+name+"("+args.map((_,i)=>"$"+(i+1)).join(",")+") as value",args)).rows[0].value;}
async function users(){await db.exec("reset role");const ids=[randomUUID(),randomUUID()];for(const id of ids)await db.query("insert into auth.users(id) values($1)",[id]);return ids;}
const input=(id,brief={},source=null)=>[id,"badminton","sample-thao-dien",new Date(Date.now()+32400000).toISOString().slice(0,19),2,"all","{}","Buổi thử",JSON.stringify(brief),source];
test("nine sport games publish, are discoverable and accept authorized individual requests", async () => {
  faker.seed(20261107);
  const [owner, player] = await users();
  const cases = [
    ["football", "sample-binh-thanh", { position: "goalkeeper", format: "7v7" }, { cost: "shared" }],
    ["badminton", "sample-thao-dien", { format: "doubles" }, { cost: "estimate", amount: 45000, unit: "person" }],
    ["pickleball", "sample-thao-dien", { format: "rotation" }, { cost: "free" }],
    ["basketball", "sample-basketball", { format: "3v3" }, { duration: 90 }],
    ["tennis", "sample-tennis", { format: "singles" }, { duration: 60 }],
    ["running", "sample-running", {}, { distance_km: 5, pace_min: 390, pace_max: 460, multiple_paces: true }],
    ["cycling", "sample-cycling", { style: "social" }, { distance_km: 25, speed_min: 15, speed_max: 20, regroup: true }],
    ["swimming", "sample-swimming", { style: "technique" }, { duration: 45 }],
    ["billiards", "sample-billiards", { format: "carom-3" }, { cost: "estimate", amount: 120000, unit: "session" }],
  ];
  const dialect = new PgDialect();
  const area = { mode: "bounds", bounds: { west: 101.8, south: 7.8, east: 116, north: 23.5 } };
  async function discover(sportId, endurance) {
    const {sql, params} = dialect.sqlToQuery(discoverGamesQuery("VN", { area, sportId, endurance }, new Date()));
    return (await db.query(sql, params)).rows.map(row => row.game);
  }
  for (const [sport, venue, choices, brief] of cases) {
    await as(owner);
    const requestId = randomUUID();
    const id = "game-" + requestId;
    const start = new Date(Date.now() + faker.number.int({ min: 10, max: 24 }) * 3600000).toISOString().slice(0, 19);
    assert.equal(await rpc("sportmap_create_game_v2", [requestId, sport, venue, start, 1, "all", JSON.stringify(choices), "Buổi thử theo môn", JSON.stringify(brief), null]), "created", sport);
    await db.exec("reset role; set role sportmap_discovery_reader");
    assert.deepEqual((await discover(sport)).find(game => game.id === id)?.brief, brief, sport);
    assert.equal((await db.query("select sportmap.public_game_sport($1) as sport", [id])).rows[0].sport, sport);
    if (sport === "running") {
      assert.deepEqual((await discover(sport, {sport, target:420, distanceKm:5})).map(game=>game.id), [id]);
      assert.deepEqual(await discover(sport, {sport, target:270}), []);
      assert.deepEqual(await discover(sport, {sport, distanceKm:4}), []);
    }
    if (sport === "cycling") {
      assert.deepEqual((await discover(sport, {sport, target:20})).map(game=>game.id), [id]);
      assert.deepEqual(await discover(sport, {sport, target:30}), []);
    }
    await as(player);
    assert.equal(await rpc("sportmap_request_slot", [id, 0]), "pending", sport);
    assert.equal(await rpc("sportmap_decide_slot", [id, player, true, 0]), "forbidden", sport);
    await as(owner);
    assert.equal(await rpc("sportmap_decide_slot", [id, player, true, 0]), "confirmed", sport);
  }
});

test("atomic intent conversion checks owner, idempotency and never grants seats to interested people",async()=>{
 const [owner,player]=await users(),intent=randomUUID(),id=randomUUID();
 await as(owner);assert.equal(await rpc("sportmap_create_play_intent",[intent,"badminton","ho-chi-minh-city","Giao lưu.","weekend"]),"saved");
 await as(player);assert.equal(await rpc("sportmap_intent_draft",[intent]),null);assert.equal(await rpc("sportmap_set_intent_interest",[intent,true]),"saved");
 assert.equal(await rpc("sportmap_create_game_v2",input(id,{cost:"free"},intent)),"invalid_intent");
 await as(owner);assert.equal((await rpc("sportmap_intent_draft",[intent])).id,intent);
 assert.equal(await rpc("sportmap_create_game_v2",input(id,{cost:"free"},intent)),"created");
 assert.equal(await rpc("sportmap_create_game_v2",input(id,{cost:"free"},intent)),"created");
 assert.equal(await rpc("sportmap_create_game_v2",input(id,{cost:"shared"},intent)),"invalid");
 assert.equal(await rpc("sportmap_intent_draft",[intent]),null);
 const other=randomUUID();assert.equal(await rpc("sportmap_create_game_v2",input(other,{},intent)),"invalid_intent");
 await db.exec("reset role");
 assert.deepEqual((await db.query("select brief,open_slots from sportmap.games where id=$1",["game-"+id])).rows[0],{brief:{cost:"free"},open_slots:2});
 assert.equal((await db.query("select count(*)::int n from sportmap.participations where game_id=$1",["game-"+id])).rows[0].n,0);
 assert.equal((await db.query("select count(*)::int n from sportmap.user_notifications where recipient_id=$1 and kind='intent_converted'",[player])).rows[0].n,1);
 assert.equal((await db.query("select count(*)::int n from sportmap.games where id=$1",["game-"+other])).rows[0].n,0);
});
test("expired forms cannot leave games; conversion failure rolls creation back and legacy clients still work",async()=>{
 const [owner]=await users(),intent=randomUUID(),expired=randomUUID(),mismatch=randomUUID();
 await as(owner);assert.equal(await rpc("sportmap_create_play_intent",[intent,"badminton","ho-chi-minh-city","Giao lưu.","weekend"]),"saved");
 await db.exec("reset role");await db.query("update sportmap.countries set core_features_enabled=false where code='VN'");
 await as(owner);assert.equal(await rpc("sportmap_create_game_v2",input(mismatch,{},intent)),"invalid_intent");
 await db.exec("reset role");await db.query("update sportmap.countries set core_features_enabled=true where code='VN'");
 await db.exec("reset role");await db.query("update sportmap.play_intents set expires_at=now()-interval '1 second' where id=$1",[intent]);
 await as(owner);assert.equal(await rpc("sportmap_create_game_v2",input(expired,{},intent)),"invalid_intent");
 assert.equal(await rpc("sportmap_create_game_v2",input(randomUUID(),{cost:"estimate",amount:1})),"invalid_brief");
 const legacy=randomUUID();assert.equal(await rpc("sportmap_create_game",input(legacy).slice(0,8)),"created");
 await db.exec("reset role");assert.equal((await db.query("select count(*)::int n from sportmap.games where id=any($1)",[["game-"+expired,"game-"+mismatch]])).rows[0].n,0);
 await db.exec("set role sportmap_discovery_reader");assert.deepEqual((await db.query("select sportmap.public_game_brief($1) as brief",["game-"+legacy])).rows[0].brief,{});
 await db.exec("reset role;set role anon");await assert.rejects(db.query("select brief from sportmap.games"),/permission denied/);await assert.rejects(db.query("select public.sportmap_intent_draft($1)",[intent]),/permission denied/);await db.exec("reset role");
});

test("public detail sport follows the public game projection without expanding reader permissions", async () => {
  const [host] = await users();
  const request = randomUUID();
  const id = "game-" + request;
  await as(host);
  await assert.rejects(db.query("select sportmap.public_game_sport($1)", [id]), /permission denied/);
  assert.equal(await rpc("sportmap_create_game_v2", input(request)), "created");
  await db.exec("reset role");
  await db.query("update sportmap.games set open_slots=0 where id=$1", [id]);
  await db.exec("set role sportmap_discovery_reader");
  assert.equal((await db.query("select sportmap.public_game_sport($1) as sport", [id])).rows[0].sport, "badminton");
  await db.exec("reset role");
  await db.query("update sportmap.games set status='draft' where id=$1", [id]);
  await db.exec("set role sportmap_discovery_reader");
  assert.equal((await db.query("select sportmap.public_game_sport($1) as sport", [id])).rows[0].sport, null);
  await db.exec("reset role");
});
