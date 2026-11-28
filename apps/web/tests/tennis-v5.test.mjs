import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PgDialect } from "drizzle-orm/pg-core";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { editableTennisCourts, tennisPlan, tennisV5CapacityMatches } from "../src/modules/games/tennis/plan.ts";
import { tennisGroupTerms } from "../src/modules/groups/tennis-terms.ts";
import { sessionPresets, presetAssessment, sessionGamePreset } from "../src/modules/games/session-presets.ts";
import { discoverGamesQuery } from "../src/modules/map/discovery-query.ts";

const rally = {
  version:1, mode:"singles", courts:["S1"], program:"rally", recruitment:"open",
  shelter:"unknown", lights:"unknown", balls:"unspecified", feeParts:[], clubDescription:null, scoring:null,
};
const doubles = {
  ...rally, mode:"rotation", program:"match", recruitment:"fill-fourth", shelter:"covered",
  lights:"available", balls:"host", feeParts:["court","balls"],
  clubDescription:{source:"Hội tennis QA",version:"v1",label:"500–700"},
  scoring:{version:1,maxSets:3,deuce:"no-ad",atSixAll:"tiebreak",finalSet:"match-tiebreak"},
};

test("TN01–TN06: keep court time, skill systems, existing seats and club terms distinct", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  await db.exec("update sportmap.countries set session_locations_enabled=true,core_features_enabled=true,sport_groups_enabled=true where code='VN'; update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true");
  const [host, member, visitor, stranger] = Array.from({length:4},()=>randomUUID());
  for (const actor of [host,member,visitor,stranger]) await db.query("insert into auth.users(id) values($1)",[actor]);
  const as = (actor, sql, args = [], role = "authenticated") => db.transaction(async tx => {
    await tx.exec("set local role " + role);
    if (actor) await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);
    return (await tx.query(sql,args)).rows;
  });
  const rpc = async (actor,name,...args) => (await as(actor,"select public."+name+"("+args.map((_,i)=>"$"+(i+1)).join(",")+") value",args))[0].value;

  const presets = sessionPresets("tennis",false,true);
  assert.deepEqual(presets.map(p=>p.id),["singles","fill-fourth","rally","regular","fixed-pair"]);
  const real = presets.filter(p=>p.destination==="game").map(p=>({
    preset_id:p.id,default_format:p.formatId,default_purpose:p.purpose,version:1,
  }));
  assert.deepEqual((await db.query("select preset_id,default_format,default_purpose,version from sportmap.session_preset_catalog where sport_id='tennis' order by preset_id")).rows,
    real.sort((a,b)=>a.preset_id.localeCompare(b.preset_id)));

  for (const value of [rally,doubles,{...rally,scoring:doubles.scoring},{...doubles,scoring:null},
    {...doubles,scoring:{...doubles.scoring,maxSets:1}},{...doubles,courts:["S1","S2"]},{...rally,feeParts:["balls","balls"]},
    {...rally,clubDescription:{source:"Hội",version:"v1"}},{...rally,mode:"fixed",recruitment:"fill-fourth"}]) {
    const [stored] = (await db.query("select sportmap.valid_tennis_plan($1::jsonb) valid",[JSON.stringify(value)])).rows;
    assert.equal(stored.valid,tennisPlan.safeParse(value).success,JSON.stringify(value));
  }

  const time = (await db.query("select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') start")).rows[0].start;
  const capacity = {participantLimit:4,simultaneous:4,hostPlays:true};
  const tennisPreset = id => presets.find(p=>p.id===id);
  const create = async ({ plan, preset, title, slots, guests, capacity, duration, assessment, request = randomUUID() }) => {
    const value = await rpc(host,"sportmap_create_preset_session",request,"VN","tennis",
      '{"kind":"catalog","venueId":"sample-tennis"}',time,slots,"all","{}","",
      JSON.stringify({tennis:plan,duration,cost:"free"}),null,JSON.stringify(assessment??presetAssessment("tennis",tennisPreset(preset))),
      null,null,JSON.stringify(capacity),JSON.stringify(guests),preset,1,title);
    return [value,"game-"+request];
  };
  const terms = {plan:doubles,preset:"fill-fourth",title:"Tennis QA cần người thứ tư",slots:1,
    capacity,guests:[null,null],duration:120};
  assert.equal(tennisV5CapacityMatches(doubles,1,capacity,2),true);
  assert.equal(tennisV5CapacityMatches(doubles,1,capacity,1),false);
  assert.equal((await create({...terms,guests:[null]}))[0],"invalid_tennis_slots");
  assert.equal((await create({...terms,plan:{...doubles,recruitment:"open"}}))[0],"invalid_preset");
  const request = randomUUID();
  const [created,game] = await create({...terms,request});
  assert.equal(created,"created");
  assert.equal((await create({...terms,request}))[0],"created");
  const [stored] = (await db.query(`select g.brief,g.open_slots,c.participant_limit,c.simultaneous,c.host_plays,
    (select count(*)::int from sportmap.game_guest_seats s where s.game_id=g.id and s.state='held') guests
    from sportmap.games g join sportmap.session_capacity c on c.game_id=g.id where g.id=$1`,[game])).rows;
  assert.deepEqual(stored,{brief:{tennis:doubles,duration:120,cost:"free"},open_slots:1,participant_limit:4,simultaneous:4,host_plays:true,guests:2});
  assert.equal(await rpc(member,"sportmap_request_slot",game,0),"pending");
  assert.equal((await db.query("select sportmap.pair_game_enabled(g) enabled from sportmap.games g where id=$1",[game])).rows[0].enabled, false);
  assert.equal(await rpc(host,"sportmap_decide_slot",game,member,true,0),"confirmed");
  assert.equal(await rpc(visitor,"sportmap_request_slot",game,0),"waitlisted");
  assert.equal(await rpc(host,"sportmap_reserve_guest_seat",game,0,randomUUID(),"Khách đến sau",null),"full");
  assert.equal(await rpc(member,"sportmap_editable_tennis_courts",game),null);
  assert.equal(editableTennisCourts.parse(await rpc(host,"sportmap_editable_tennis_courts",game)).duration,120);
  assert.equal(await rpc(host,"sportmap_change_tennis_courts",game,0,randomUUID(),'["S2"]',75,3),"invalid");
  const changeKey = randomUUID();
  assert.equal(await rpc(host,"sportmap_change_tennis_courts",game,0,changeKey,'["S2"]',75,4),"rescheduled");
  assert.equal(await rpc(host,"sportmap_change_tennis_courts",game,0,changeKey,'["S2"]',75,4),"rescheduled");
  assert.equal(await rpc(host,"sportmap_change_tennis_courts",game,0,randomUUID(),'["S2"]',60,4),"stale");
  const [revised] = (await db.query(`select g.brief->>'duration' duration,g.open_slots,h.brief->>'duration' previous,p.status
    from sportmap.games g join sportmap.game_schedule_history h on h.game_id=g.id
    join sportmap.participations p on p.game_id=g.id where g.id=$1 and p.player_id=$2`,[game,member])).rows;
  assert.deepEqual(revised,{duration:"75",open_slots:0,previous:"120",status:"needs_reconfirmation"});
  assert.equal(await rpc(member,"sportmap_reconfirm_slot",game,0),"stale");
  assert.equal(await rpc(member,"sportmap_reconfirm_slot",game,1),"confirmed");

  const practice = { ...presetAssessment("tennis",tennisPreset("rally")), requirement:"range",
    systemId:"usta.ntrp.entered",systemVersion:1,source:"external-unverified",min:2.5,max:3.5 };
  const practiceTerms = {plan:rally,preset:"rally",title:"Tennis QA tập rally",slots:1,guests:[],
    capacity:{participantLimit:2,simultaneous:2,hostPlays:true},duration:60,assessment:practice};
  assert.equal((await create({...practiceTerms,duration:undefined}))[0],"invalid_brief");
  const [saved,practiceId] = await create(practiceTerms);
  assert.equal(saved,"created");
  const criteria = {version:2,sportId:"tennis",formatIds:["singles"],purpose:"practice",
    level: {systemId:"usta.ntrp.entered",systemVersion:1,source:"external-unverified",min:3,max:3}};
  const query = (input, min, max) => new PgDialect().sqlToQuery(discoverGamesQuery("VN", {
    area:{mode:"bounds",bounds:{west:101.8,south:7.8,east:116,north:23.5}},
    sportId:"tennis",criteria:{...criteria,level:{...input,min,max}},
  },new Date(),undefined,true,true));
  const found = query(criteria.level,3,3);
  assert.deepEqual((await as(null,found.sql,found.params,"sportmap_discovery_reader")).map(row=>row.game.id),[practiceId]);
  const other = query(criteria.level,4,4);
  assert.deepEqual(await as(null,other.sql,other.params,"sportmap_discovery_reader"),[]);
  const ordinal = query({systemId:"sportmap.tennis.self",systemVersion:1,source:"self"},3,3);
  assert.deepEqual(await as(null,ordinal.sql,ordinal.params,"sportmap_discovery_reader"),[]);

  await db.exec(`insert into sportmap.verified_tennis_courts(venue_id,court_label,surface,source_url,version)
    values('sample-tennis','S1','hard','https://example.test/court',1)`);
  await assert.rejects(as(host,"update sportmap.verified_tennis_courts set surface='grass'"),/permission denied/);
  const readCourts = () => as(null,"select surface from sportmap.verified_tennis_courts",[],"sportmap_discovery_reader");
  assert.deepEqual(await readCourts(),[{surface:"hard"}]);

  const group = randomUUID();
  assert.equal(await rpc(host,"sportmap_create_sport_group","VN",group,"club","Hội tennis QA","sample-tennis","tennis",1,"19:00",4,null),"saved");
  const configured = [ "VN",group,0,randomUUID(),"month",300000,60000,120 ];
  assert.equal(await rpc(member,"sportmap_save_tennis_group_terms",...configured),"forbidden");
  assert.equal(await rpc(host,"sportmap_save_tennis_group_terms",...configured),"saved");
  assert.equal(await rpc(host,"sportmap_save_tennis_group_terms",...configured),"saved");
  assert.equal(await rpc(host,"sportmap_save_tennis_group_terms","VN",group,0,randomUUID(),"month",350000,80000,120),"stale");
  assert.equal(await rpc(stranger,"sportmap_tennis_group_terms","VN",group),null);
  const owner = tennisGroupTerms.parse(await rpc(host,"sportmap_tennis_group_terms","VN",group));
  assert.deepEqual(owner,{version:1,period:"month",memberFee:300000,dropinFee:60000,duration:120,editable:true});
  const [code] = (await db.query("select join_code from sportmap.sport_groups where id=$1",[group])).rows;
  assert.equal(await rpc(member,"sportmap_request_group_membership","VN",code.join_code,"Hội viên QA"),"saved");
  assert.equal(await rpc(member,"sportmap_tennis_group_terms","VN",group),null);
  const [connection] = (await db.query("select id from sportmap.sport_group_members where group_id=$1 and user_id=$2",[group,member])).rows;
  assert.equal(await rpc(host,"sportmap_manage_sport_group","VN",group,"approve",connection.id),"saved");
  assert.equal(tennisGroupTerms.parse(await rpc(member,"sportmap_tennis_group_terms","VN",group)).editable,false);
  assert.equal(await rpc(host,"sportmap_manage_sport_group","VN",group,"generate",null),"saved");
  const [occurrence] = (await db.query("select id from sportmap.sport_group_occurrences where group_id=$1 and starts_at>now() order by starts_at limit 1",[group])).rows;
  assert.equal(await rpc(member,"sportmap_set_group_rsvp","VN",occurrence.id,true),"saved");
  const preview = await rpc(host, "sportmap_group_publication", "VN", occurrence.id);
  const publicPlan = [randomUUID(), "VN", occurrence.id, preview.version, preview.pricing.version, false, "tennis",
    '{"kind":"catalog","venueId":"sample-tennis"}', preview.startsAt, 4, "all", "{}", "",
    JSON.stringify({ tennis: rally, duration: 90, cost: "free" }), null,
    JSON.stringify(presetAssessment("tennis", sessionGamePreset("tennis", "rally"))), null, null,
    '{"participantLimit":4,"simultaneous":2,"hostPlays":false}', "[]", "rally", 1, "Rally hội tennis QA"];
  assert.equal(await rpc(host, "sportmap_publish_group_session", ...publicPlan.with(4, 0)), "stale_group_occurrence");
  assert.equal(await rpc(host, "sportmap_publish_group_session", ...publicPlan), "created");
  assert.equal(await rpc(host,"sportmap_save_tennis_group_terms","VN",group,1,randomUUID(),"month",320000,80000,100),"saved");
  assert.equal(await rpc(host,"sportmap_publish_group_occurrence","VN",occurrence.id),"saved");
  const [publicTerms] = (await db.query("select g.brief,g.open_slots from sportmap.games g join sportmap.sport_group_occurrences o on o.game_id=g.id where o.id=$1",[occurrence.id])).rows;
  assert.deepEqual(publicTerms,{brief:{tennis:rally,cost:"estimate",unit:"person",amount:60000,duration:120},open_slots:3});
  assert.equal(await rpc(member,"sportmap_set_group_rsvp_v2","VN",occurrence.id,false,0),"saved");
  assert.equal((await db.query("select approved from sportmap.sport_group_members where id=$1",[connection.id])).rows[0].approved,true);

  await db.exec("update sportmap.venues set is_public=false where id='sample-tennis'");
  assert.deepEqual(await readCourts(),[]);
});
