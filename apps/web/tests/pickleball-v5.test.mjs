import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import { PgDialect } from "drizzle-orm/pg-core";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { defaultPickleballPlan, parseDuprMilli, pickleballPlan } from "../src/modules/games/pickleball/plan.ts";
import { pickleballRatings } from "../src/modules/games/pickleball/ratings.ts";
import { courtRotation, suggestRound } from "../src/modules/games/court-rotation.ts";
import { sessionPresets, presetAssessment } from "../src/modules/games/session-presets.ts";
import { canonicalCriteria, searchCriteriaSchema, searchMatchKind } from "../src/modules/games/search-criteria.ts";
import { discoverGamesQuery } from "../src/modules/map/discovery-query.ts";

const social = defaultPickleballPlan("doubles");
const fixed = {
  ...social, mode: "fixed",
  teamRule: { mode: "host-review", minimum: 2000, maximum: 4400, teamMeasure: "average", teamMaximum: 3800 },
};

test("PB01–PB06: upgrade without remapping DUPR, search by scope, enforce pair consent and keep the court queue separate from admission", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  const previous = "20261119001300_v5_badminton_rotation.sql";
  await initializeDatabase(db, { through: previous });
  const [host, first, second, third, fourth, stranger] = Array.from({ length: 6 }, () => randomUUID());
  for (const [index, actor] of [host, first, second, third, fourth, stranger].entries()) {
    await db.query("insert into auth.users(id) values($1)", [actor]);
    await db.query("insert into sportmap.player_profiles(user_id,city_id,display_name) values($1,'ho-chi-minh-city',$2)", [actor, "Bạn QA " + index]);
  }
  await db.exec("update sportmap.countries set session_locations_enabled=true,core_features_enabled=true where code='VN'; update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true");
  const legacy = { version: 1, sportId: "pickleball", disciplineId: "pickleball", formatId: "doubles", requirement: "range",
    systemId: "dupr.entered", systemVersion: 1, source: "external-unverified", min: 3, max: 4, metrics: {}, context: {} };
  await db.query("update sportmap.games set sport_domain=$1 where id='sample-pickleball-doubles'", [JSON.stringify(legacy)]);
  const migrations = new URL("../../../supabase/migrations/", import.meta.url);
  for (const name of (await readdir(migrations)).filter(name => name.endsWith(".sql") && name > previous).sort())
    await db.exec(await readFile(new URL(name, migrations), "utf8"));
  assert.deepEqual((await db.query("select sport_domain from sportmap.games where id='sample-pickleball-doubles'")).rows[0].sport_domain, legacy);
  assert.equal((await db.query("select count(*)::int count from sportmap.pickleball_ratings")).rows[0].count, 0);

  const as = (actor, statement, args = [], role = "authenticated") => db.transaction(async tx => {
    await tx.exec("set local role " + role);
    if (actor) await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query(statement, args)).rows;
  });
  const rpc = async (actor, name, ...args) => (await as(actor, "select public." + name + "(" + args.map((_, i) => "$" + (i+1)).join(",") + ") result", args))[0].result;
  const save = (actor, scope, value, version, key = randomUUID()) => rpc(actor, "sportmap_save_pickleball_rating", scope, value, version, key);
  const ratings = async actor => pickleballRatings.parse(JSON.parse(
    JSON.stringify(await as(actor, "select * from public.sportmap_my_pickleball_ratings()")),
  ));
  const time = (await db.query("select to_char((now()+interval '55 minutes') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') start")).rows[0].start;
  const presets = sessionPresets("pickleball", false, true);
  assert.deepEqual(presets.map(row => row.id), ["social-rotation","fixed-pair","find-partner","drills","singles"]);
  const create = async ({ plan, slots = 3, name, preset = "fixed-pair", guests = [], hostPlays = false, key = randomUUID() }) => {
    const value = presets.find(row => row.id === preset);
    const result = await rpc(host, "sportmap_create_preset_session", key,"VN","pickleball",
      '{"kind":"catalog","venueId":"sample-thao-dien"}',time,slots,"all","{}","",JSON.stringify({ pickleball: plan, duration: 90 }),null,
      JSON.stringify(presetAssessment("pickleball",value)),null,null,
      JSON.stringify({ participantLimit:slots+guests.length+Number(hostPlays), simultaneous:Math.min(4,slots+guests.length+Number(hostPlays)), hostPlays }),
      JSON.stringify(guests),preset,1,name);
    return [result, "game-" + key];
  };

  for (const value of [fixed, social, { ...fixed, courts:"Sân" }, { ...fixed, courts:["A","a"] },
    { ...fixed, ratingType:"singles" }, { ...fixed, teamRule:{...fixed.teamRule, teamMaximum:6000} },
    { ...social, mode:"fixed", teamRule:undefined }, { ...fixed, teamRule:{...fixed.teamRule, minimum:3555.5} }]) {
    const sql = (await db.query("select sportmap.valid_pickleball_plan($1::jsonb) ok", [JSON.stringify(value)])).rows[0].ok;
    assert.equal(sql, pickleballPlan.safeParse(value).success, JSON.stringify(value));
  }
  assert.equal(parseDuprMilli("3,450"),3450);
  assert.equal(parseDuprMilli("3.45"),3450);
  assert.ok(Number.isNaN(parseDuprMilli("3.4459")));
  assert.equal((await create({ plan:fixed, name:"Điều lệ QA", guests:[null] }))[0],"invalid_capacity");
  const [result, game] = await create({ plan:fixed, name:"Điều lệ QA" });
  assert.equal(result,"created");
  assert.equal(await rpc(first,"sportmap_request_slot",game,0),"pair_required");
  assert.equal(await rpc(first,"sportmap_request_slot_v2",game,0,null),"pair_required");
  assert.equal(await rpc(host,"sportmap_reserve_guest_seat",game,0,randomUUID(),"Khách QA",null),"unavailable");
  await assert.rejects(as(stranger, "select * from sportmap.pickleball_ratings"), /permission denied/);
  assert.deepEqual(await ratings(stranger),[]);

  const spec = { version:2,sportId:"pickleball",formatIds:["doubles"],pickleball:{ ratingType:"gender-doubles",playerRating:4250,acceptsNr:true } };
  const candidate = presetAssessment("pickleball",presets.find(row=>row.id==="fixed-pair"));
  for (const criteria of [spec, { ...spec,pickleball:{...spec.pickleball,playerRating:4500} },
    { ...spec,pickleball:{...spec.pickleball,ratingType:"mixed-doubles"} }, { ...spec,pickleball:{program:"drop"} },
    { ...spec,pickleball:{ratingType:"singles"} }, { ...spec,pickleball:{playerRating:3000} },
    { ...spec,pickleball:{acceptsNr:false} }, { ...spec,pickleball:{ratingType:"gender-doubles",playerRating:2000.1} }]) {
    const validated = searchCriteriaSchema.safeParse(criteria);
    const [data] = (await db.query(`select sportmap.valid_game_search_criteria($1) valid,
      sportmap.game_search_match_kind('pickleball',$2,$1,'all','{}',$3) match`, [JSON.stringify(criteria),JSON.stringify(candidate),JSON.stringify({pickleball:fixed})])).rows;
    assert.equal(data.valid,validated.success,JSON.stringify(criteria));
    if (validated.success) assert.equal(data.match,searchMatchKind({sportId:"pickleball",assessment:candidate,brief:{pickleball:fixed}},validated.data));
  }
  assert.equal(searchMatchKind({ sportId:"pickleball",assessment:legacy }, spec),null);
  const search = async criteria => {
    const q = new PgDialect().sqlToQuery(discoverGamesQuery("VN", {
      area:{mode:"bounds",bounds:{west:101.8,south:7.8,east:116,north:23.5}},sportId:"pickleball",criteria:canonicalCriteria(criteria),
    },new Date(),undefined,true,true));
    return as(null,q.sql,q.params,"sportmap_discovery_reader");
  };
  assert.deepEqual((await search(spec)).map(row=>row.game.id),[game]);
  assert.deepEqual(await search({...spec,pickleball:{...spec.pickleball,playerRating:4500}}),[]);

  const connect = async (a,b) => {
    const id = randomUUID();
    await db.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status) values($1,$2,$3,'pickleball','accepted')", [id,a,b]);
    return id;
  };
  const change = (actor,op,id,revision=0) => rpc(actor,"sportmap_change_game_pair",game,revision,op,id);
  const review = (actor,op,id) => rpc(actor,"sportmap_review_pickleball_pair",game,0,op,id);
  const getPair = async connection => (await db.query("select id from sportmap.game_pair_requests where game_id=$1 and connection_id=$2",[game,connection])).rows[0].id;
  const slots = async id => (await db.query("select open_slots from sportmap.games where id=$1",[id])).rows[0].open_slots;
  const link = await connect(first,second);
  assert.equal(await change(first,"invite",link),"invited");
  const pair = await getPair(link);
  assert.equal(await change(host,"approve",pair),"unavailable");
  assert.equal(await change(second,"accept",pair),"pending");
  assert.equal(await change(stranger,"approve",pair),"forbidden");
  assert.deepEqual(await as(stranger,"select * from public.sportmap_pickleball_pair_reviews()"),[]);
  assert.equal(await save(first,"mixed-doubles",5300,0),"saved");
  assert.equal(await change(host,"approve",pair),"rating_review_required");

  const requestKey = randomUUID();
  assert.equal(await save(first,"gender-doubles",5000,0,requestKey),"saved");
  assert.equal(await save(first,"gender-doubles",5000,0,requestKey),"saved");
  assert.equal(await save(first,"gender-doubles",4000,0,requestKey),"invalid");
  assert.equal(await save(first,"gender-doubles",4000,0),"stale");
  assert.equal(await save(second,"gender-doubles",2000,0),"saved");
  assert.equal((await ratings(first)).length,2);
  assert.equal(await review(host,"approve",pair),"rating_out_of_range");
  assert.equal(await save(first,"gender-doubles",4200,1),"saved");
  assert.equal(await save(second,"gender-doubles",4100,1),"saved");
  assert.equal(await review(host,"approve",pair),"rating_out_of_range");
  assert.equal(await save(second,"gender-doubles",null,2),"saved");
  assert.equal((await ratings(second))[0].value_milli,null);
  assert.equal(await change(host,"queue",pair),"rating_review_required");
  assert.equal(await review(host,"approve",pair),"approved");
  assert.equal(await review(host,"approve",pair),"approved");
  const [audit] = (await db.query("select decision,approved_at is not null as linked from sportmap.pickleball_pair_reviews where pair_id=$1",[pair])).rows;
  assert.deepEqual(audit,{decision:"missing-accepted",linked:true});
  assert.equal(await slots(game),1);
  const getFixed = actor => as(actor,"select id from public.sportmap_my_fixed_pickleball_pairs()");
  assert.deepEqual(await getFixed(second),[{id:pair}]);
  assert.deepEqual(await getFixed(host),[]);

  const queuedLink = await connect(third,fourth);
  assert.equal(await save(third,"gender-doubles",3300,0),"saved");
  assert.equal(await save(fourth,"gender-doubles",3500,0),"saved");
  assert.equal(await change(third,"invite",queuedLink),"invited");
  const queuedPair = await getPair(queuedLink);
  assert.equal(await change(fourth,"accept",queuedPair),"pending");
  assert.equal(await change(host,"approve",queuedPair),"full");
  assert.equal(await change(host,"queue",queuedPair),"queued");
  assert.equal(await rpc(first,"sportmap_withdraw_slot",game,0),"pair_release_required");
  assert.equal(await rpc(host,"sportmap_release_pickleball_pair",game,0,pair),"forbidden");
  assert.equal(await rpc(first,"sportmap_release_pickleball_pair",game,1,pair),"stale");
  assert.equal(await rpc(first,"sportmap_release_pickleball_pair",game,0,pair),"cancelled");
  assert.equal(await rpc(first,"sportmap_release_pickleball_pair",game,0,pair),"cancelled");
  assert.equal(await slots(game),1);
  assert.equal(await change(third,"confirm",queuedPair),"pair_confirmed_waiting");
  assert.equal(await change(fourth,"confirm",queuedPair),"approved");
  assert.deepEqual(await getFixed(fourth),[{id:queuedPair}]);
  assert.deepEqual(await getFixed(second),[]);
  assert.equal((await db.query("select count(*)::int n from sportmap.user_notifications where kind='pickleball_pair_released'")).rows[0].n,2);
  const newLink = await connect(first,stranger);
  assert.equal(await change(first,"invite",newLink),"invited");
  assert.equal(await change(host,"approve",await getPair(newLink)),"unavailable");

  const current = await rpc(host,"sportmap_session_terms",game);
  const newTerms = { ...current.terms, fee:{ cost:"estimate", amount:40000, unit:"person" } };
  assert.equal(await rpc(host,"sportmap_update_session_terms",game,0,randomUUID(),
    JSON.stringify(current.terms),JSON.stringify(newTerms)),"rescheduled");
  const participants = async () => (await db.query(
    "select status,count(*)::int n from sportmap.participations where game_id=$1 and player_id in ($2,$3) group by status",
    [game,third,fourth],
  )).rows;
  assert.equal(await rpc(third,"sportmap_reconfirm_slot",game,0),"stale");
  assert.equal(await rpc(third,"sportmap_reconfirm_slot",game,1),"pair_confirmed_waiting");
  assert.equal(await rpc(third,"sportmap_reconfirm_slot",game,1),"pair_confirmed_waiting");
  assert.deepEqual(await participants(),[{status:"needs_reconfirmation",n:2}]);
  assert.equal(await rpc(fourth,"sportmap_reconfirm_slot",game,1),"confirmed");
  assert.deepEqual(await participants(),[{status:"confirmed",n:2}]);
  assert.equal(await slots(game),1);

  const revisedTerms = { ...newTerms, fee:{cost:"estimate",amount:45000,unit:"person"} };
  assert.equal(await rpc(host,"sportmap_update_session_terms",game,1,randomUUID(),
    JSON.stringify(newTerms),JSON.stringify(revisedTerms)),"rescheduled");
  assert.equal(await rpc(third,"sportmap_reconfirm_slot",game,2),"pair_confirmed_waiting");
  const block = randomUUID();
  await db.query(`insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status)
    values($1,$2,$3,'tennis','pending')`, [block,host,fourth]);
  assert.equal(await rpc(fourth,"sportmap_answer_player_invite",block,"blocked"),"saved");
  assert.equal(await rpc(third,"sportmap_reconfirm_slot",game,1),"stale");
  assert.deepEqual(await participants(),[{status:"needs_reconfirmation",n:2}]);
  assert.equal(await rpc(fourth,"sportmap_reconfirm_slot",game,2),"expired");
  assert.equal(await rpc(third,"sportmap_reconfirm_slot",game,2),"expired");
  assert.deepEqual(await participants(),[{status:"expired",n:2}]);
  assert.equal(await slots(game),3);
  assert.deepEqual(await getFixed(fourth),[]);
  assert.equal((await db.query(`select status from sportmap.game_pair_requests where id=$1`,[queuedPair])).rows[0].status,"approved");

  const [technical, drills] = await create({ plan:{...social,program:"drop",acceptsNr:false,ratingType:"mixed-doubles"}, name:"Tập drop QA", preset:"drills" });
  assert.equal(technical,"created");
  assert.equal(await rpc(third,"sportmap_request_slot",drills,0),"rating_required");
  assert.equal(await save(third,"mixed-doubles",3900,0),"saved");
  assert.equal(await rpc(third,"sportmap_request_slot",drills,0),"pending");

  const [open, socialId] = await create({ plan:{...social,partial:true},name:"Xoay sân QA",preset:"social-rotation",slots:2,guests:[null,null],hostPlays:true });
  assert.equal(open,"created");
  assert.equal(await rpc(first,"sportmap_request_slot",socialId,0),"pending");
  assert.equal(await rpc(host,"sportmap_decide_slot",socialId,first,true,0),"confirmed");
  assert.equal(await rpc(stranger,"sportmap_court_rotation",socialId),null);
  const board = async actor => courtRotation.parse(await rpc(actor,"sportmap_court_rotation",socialId));
  const initial = await board(host);
  assert.equal(initial.people.length,4);
  assert.ok(initial.people.some(row=>row.pickleballRating?.value===4200));
  assert.ok((await board(first)).people.every(row=>!row.pickleballRating));
  for (const [index,person] of initial.people.entries())
    assert.equal(await rpc(host,"sportmap_update_court_rotation",socialId,0,index,randomUUID(),"presence",person.key,"ready",null),"saved");
  const ready = await board(host);
  const picks = suggestRound(ready);
  assert.equal(Object.keys(picks).length,4);
  assert.equal(await rpc(host,"sportmap_update_court_rotation",socialId,0,ready.version,randomUUID(),"start",null,null,JSON.stringify(picks)),"saved");
  assert.equal(await rpc(host,"sportmap_update_court_rotation",socialId,0,ready.version+1,randomUUID(),"finish",null,null,null),"saved");
  assert.equal((await board(host)).rounds,1);
  assert.equal(await slots(socialId),1);
});
