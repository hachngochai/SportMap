import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {readFile} from "node:fs/promises";
import {initializeDatabase, newDatabase} from "./fixtures/db.mjs";
import {onboardingDestination, onboardingPath, profileEditorAfterOnboarding, shouldStartOnboarding} from "../src/modules/onboarding/contract.ts";
import {signInDestination} from "../src/modules/auth/destination.ts";
import {hasManualSearch} from "../src/modules/recommendations/contract.ts";
import {emptyAssessment} from "../src/modules/games/sport-domain.ts";

test("V6 onboarding uses the V5 destination allowlist and preserves urgent deep links", () => {
  const base = {version:1,status:"not_started",hasProfile:false,revision:0,step:1,draft:{}};
  const join = "/games/may-choi/join?from=share";
  assert.equal(onboardingDestination("https://other.example"),"/my-games");
  assert.equal(onboardingDestination("//other.example"),"/my-games");
  assert.equal(signInDestination(onboardingPath(join)),onboardingPath(join));
  assert.equal(signInDestination("/onboarding?next=%2F%2Fother.example"),"/my-games");
  assert.equal(shouldStartOnboarding(base,join),true);
  assert.equal(shouldStartOnboarding(base,"/my-games#slot-my-offer"),false);
  for (const action of ["review=1","group=change","group=reconfirm"]) {
    const target="/games/may-choi/join?"+action;
    assert.equal(signInDestination(target),target);
    assert.equal(shouldStartOnboarding(base,target),false);
  }
  assert.equal(profileEditorAfterOnboarding(join),"/account/edit?returnTo="+encodeURIComponent(join));
  assert.equal(profileEditorAfterOnboarding("/account/edit?from=players"),"/account/edit?from=players");
  const player="/players/8165e857-75a9-4a70-a455-e9c67762fc4b";
  const account="/account?returnTo="+encodeURIComponent(player);
  assert.equal(profileEditorAfterOnboarding(account),"/account/edit?returnTo="+encodeURIComponent(player));
  assert.equal(signInDestination(profileEditorAfterOnboarding(player)),profileEditorAfterOnboarding(player));
  assert.equal(shouldStartOnboarding({...base,status:"deferred"},join),false);
  assert.equal(shouldStartOnboarding({...base,hasProfile:true},join),false);
});

test("Manual geography, text, and V5 sport criteria take precedence over recommendations", () => {
  const bounds = {west:101,east:116,south:7,north:24};
  const query = {area:{mode:"bounds",bounds}};
  assert.equal(hasManualSearch(query,bounds),false);
  const active = [{sportId:"tennis"},{query:"Tân Bình"},{time:{preset:"today"}},
    {area:{mode:"region",regionId:"vn-hcm"}},{waitlistOnly:true},{soloOnly:true},{venueId:"test"}];
  for (const filter of active) assert.equal(hasManualSearch({...query,...filter},bounds),true,JSON.stringify(filter));
});

test("V6 upgrade, V5 profile ownership, resume, rank before LIMIT, and reversible capability", async () => {
  const db = newDatabase();
  const [actor, host, blocked, legacy] = Array.from({length:4},randomUUID);
  const rpc = async (name, args = []) => (await db.query(
    `select public.sportmap_${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) value`,args
  )).rows[0].value;
  const as = async (id, role = "authenticated") => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id ?? ""]);
    await db.exec("set role " + role);
  };
  const write = (revision,key,command,value={}) => rpc("v6_save_onboarding",[revision,key,command,JSON.stringify(value)]);
  const readyArea = {city:"ho-chi-minh-city",mode:"hidden",cell:null};
  const fullProfile = ["ho-chi-minh-city","hidden","weekend","practice",["tennis"],"","Tên V5","","{}",null,"{}"];
  try {
    await initializeDatabase(db,{through:"20261119006000_v5_private_occurrence_attendees.sql"});
    for (const id of [actor,host,blocked,legacy]) await db.query("insert into auth.users(id) values ($1)",[id]);
    await db.exec("update sportmap.aa_capability set ready=true,profile_policy=true");
    await as(legacy);
    assert.equal(await rpc("save_discovery_profile_v2",fullProfile),"saved");
    await db.exec("reset role");
    for (const file of [
      "20261121000100_v6_profile_preferences.sql",
      "20261121000200_v6_recommendations.sql",
      "20261121000300_v6_live.sql",
      "20261121000400_v6_feedback.sql",
      "20261122000100_v6_recommendation_live_revision.sql",
      "20261122000200_v6_player_page_snapshot.sql",
      "20261122000300_profile_render_reads.sql",
      "20261122000400_availability_overlap.sql",
      "20261122000500_sportmap_audit_fixes.sql",
    ]) {
      await db.exec(await readFile(new URL("../../../supabase/migrations/"+file,import.meta.url),"utf8"));
    }
    const [capability] = (await db.query("select enabled, live_enabled, feedback_enabled from sportmap.v6_capability")).rows;
    assert.deepEqual(capability,{enabled:false,live_enabled:false,feedback_enabled:false});
    await as(null,"anon");
    await assert.rejects(rpc("my_player_page",["VN",true]),/permission denied/);
    await as(blocked);
    assert.equal((await rpc("my_player_page",["VN",true])).profile,null);
    await as(legacy);
    const legacyPage = await rpc("my_player_page",["VN",false]);
    assert.deepEqual(legacyPage.profile,{city_id:"ho-chi-minh-city",visible:false,play_time:"weekend",play_style:"practice",sports:["tennis"]});
    assert.deepEqual(legacyPage.invites,[]);
    assert.equal(legacyPage.assessments,null);
    assert.equal(legacyPage.availability,null);
    await db.exec("reset role");
    await db.query("insert into sportmap.account_restrictions(user_id,reason) values($1,'fixture')",[blocked]);
    await as(blocked);
    assert.equal(await rpc("my_player_page",["VN",true]),null);
    await db.exec("reset role");
    await db.query("delete from sportmap.account_restrictions where user_id=$1",[blocked]);
    const level = {requirement:"range",systemVersion:1,source:"external-unverified",min:3,max:3.5};
    const ntrp = {...level,disciplineId:"tennis",formatId:"singles",systemId:"usta.ntrp.entered"};
    const dupr = {...level,disciplineId:"pickleball",formatId:"doubles",systemId:"dupr.entered"};
    const signals = async (sport,game,preferences) => ({...(await db.query(
      "select * from sportmap.v6_assessment_signals($1,$2,'{}','{}',$3)",
      [sport,JSON.stringify(game),JSON.stringify(preferences)],
    )).rows[0]});
    assert.deepEqual(await signals("tennis",ntrp,[ntrp]),{level_match:true,format_match:true,pace_match:null});
    assert.deepEqual(await signals("pickleball",dupr,[ntrp]),{level_match:null,format_match:false,pace_match:null});
    assert.deepEqual(await signals("tennis",ntrp,[]),{level_match:null,format_match:null,pace_match:null});
    const pool = {...level,disciplineId:"pool",formatId:"pool-9",systemId:"pool.manup.entered"};
    const carom = {...level,disciplineId:"carom",formatId:"three-cushion",systemId:"carom.self"};
    assert.deepEqual(await signals("billiards",carom,[pool]),{level_match:null,format_match:false,pace_match:null});
    const running = {...emptyAssessment("running"),metrics:{paceMin:430,paceMax:480}};
    const nearPace = {...running,metrics:{paceMin:445,paceMax:490}};
    const farPace = {...running,metrics:{paceMin:300,paceMax:355}};
    assert.deepEqual(await signals("running",running,[nearPace]),{level_match:null,format_match:true,pace_match:true});
    assert.deepEqual(await signals("running",running,[farPace]),{level_match:null,format_match:true,pace_match:false});
    await as(actor);
    assert.equal(await rpc("v6_my_onboarding"),null);
    assert.deepEqual(await write(0,randomUUID(),"defer"),{error:"forbidden"});
    await db.exec("reset role");
    await db.exec("update sportmap.v6_capability set enabled=true");
    await as(actor);
    assert.equal((await rpc("v6_my_onboarding")).status,"not_started");
    assert.deepEqual(await write(0,randomUUID(),"sports",{name:"",sports:["badminton"]}),{error:"nickname"});
    assert.deepEqual(await write(0,randomUUID(),"sports",{name:"An",sports:["badminton","badminton"]}),{error:"sport_ids"});
    const kickoff = randomUUID();
    const sports = {name:"An",sports:["badminton","running"],goal:"group"};
    const saved = await write(0,kickoff,"sports",sports);
    assert.equal(saved.step,2);
    assert.deepEqual(await write(0,kickoff,"sports",sports),saved);
    assert.deepEqual(await write(0,randomUUID(),"area",readyArea),{error:"conflict"});
    assert.deepEqual(await write(1,randomUUID(),"area",{...readyArea,mode:"profile"}),{error:"target_cell"});
    await as(blocked);
    assert.equal((await rpc("v6_my_onboarding")).status,"not_started");
    assert.equal(await rpc("v6_recommendation_context"),null);
    await as(actor);
    const deferred = await write(1,randomUUID(),"defer");
    assert.equal(deferred.status,"deferred");
    assert.deepEqual(deferred.draft.sports,sports.sports);
    assert.equal((await write(2,randomUUID(),"area",readyArea)).step,3);
    const finishKey = randomUUID();
    const finished = await write(3,finishKey,"finish");
    assert.equal(finished.status,"ready");
    assert.equal((await rpc("v6_my_preferences")).goal,"group");
    assert.deepEqual(await write(3,finishKey,"finish"),finished);
    assert.equal((await rpc("my_player_details")).display_name,"An");
    assert.equal(await rpc("my_availability"),null);
    assert.equal(await rpc("my_discovery_mode"),"hidden");
    const selectedSports = async () => (await db.query("select sports from public.sportmap_my_player_profile()")).rows[0].sports;
    assert.deepEqual(await selectedSports(),["badminton","running"]);
    assert.deepEqual(await rpc("my_sport_domains"),{badminton:[],running:[]});
    assert.equal(await rpc("v6_save_appearance",["forest","dark","off",true,0]),"saved");
    assert.equal(await rpc("v6_save_appearance",["ivory","dark","off",true,0]),"conflict");
    await as(legacy);
    assert.equal((await rpc("v6_my_onboarding")).status,"ready");
    await write(0,randomUUID(),"sports",{name:"Ghi đè",sports:["swimming"]});
    assert.equal((await rpc("my_player_details")).display_name,"Tên V5");
    assert.equal(await rpc("my_discovery_mode"),"hidden");
    assert.equal((await rpc("v6_my_preferences")).palette,null);
    await assert.rejects(db.query("select * from sportmap.v6_onboarding"),/permission denied/);

    await db.exec("reset role");
    const {rows:[{id:venue}]} = await db.query("select id from sportmap.venues where city_id='ho-chi-minh-city' and is_public limit 1");
    assert.ok(venue);
    for (const [id,sport,owner,delay,status,slots] of [
      ...Array.from({length:7},(_,i)=>[`v6-earlier-${i}`,"tennis",host,i+1,"open",1]),
      ["v6-top","badminton",host,20,"open",2],["v6-blocked","badminton",blocked,9,"open",2],
      ["v6-full","badminton",host,9,"open",0],["v6-cancelled","badminton",host,9,"cancelled",2],
    ]) {
      await db.query(`insert into sportmap.games(id,sport_id,host_user_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status)
        values($1,$2,$3,$4,$1,$1,now()+make_interval(hours=>$5),$6,'all',0,$7)`,[id,sport,owner,venue,delay,slots,status]);
    }
    const group = randomUUID();
    await db.query(`insert into sportmap.sport_groups(id,owner_id,kind,name,venue_id,sport_id,weekday,local_time,capacity)
      values($1,$2,'regular','QA group','sample-thao-dien','badminton',1,'18:00',4)`,[group,host]);
    await db.query(`insert into sportmap.sport_group_occurrences(group_id,game_id,local_date,starts_at)
      select $1,id,starts_at::date,starts_at from sportmap.games where id='v6-top'`,[group]);
    await db.query("insert into sportmap.player_invites(sender_id,recipient_id,sport_id,status) values ($1,$2,'badminton','blocked')",[actor,blocked]);
    await as(actor);
    const context = await rpc("v6_recommendation_context");
    assert.match(context.catalogRevision,/^[1-9]\d*$/);
    const anchor = new Date().toISOString();
    const initial = await rpc("v6_recommendations",["VN",context.revision,anchor,null,null,null]);
    assert.equal(initial.status,"ok");
    assert.equal(initial.results[0].id,"v6-top");
    assert.ok(initial.results[0].reasons.includes("sport"));
    assert.ok(initial.results[0].reasons.includes("goal"));
    assert.equal(initial.results[0].rank,10);
    assert.ok(initial.results.every(row=>!["v6-blocked","v6-full","v6-cancelled"].includes(row.id)));
    assert.equal(initial.results.length,5);
    const edge = initial.results[3];
    const more = await rpc("v6_recommendations",["VN",context.revision,anchor,edge.rank,edge.startsAt,edge.id]);
    assert.ok(more.results.length);
    assert.ok(more.results.every(row=>!initial.results.slice(0,4).some(previous=>previous.id===row.id)));
    await rpc("v6_set_recommendations",[null,"badminton",false]);
    assert.deepEqual(await rpc("v6_recommendations",["VN",context.revision,anchor,null,null,null]),{status:"stale"});
    const preferences = await rpc("v6_my_preferences");
    assert.equal(preferences.theme,"dark");
    assert.deepEqual(preferences.lessSports,["badminton"]);
    await db.exec("reset role");
    await db.query("insert into sportmap.participations(game_id,player_id,status) values('v6-top',$1,'confirmed')",[actor]);
    await as(actor);
    const cycling = emptyAssessment("cycling","profile");
    assert.equal(await rpc("save_discovery_profile_v5",[
      "ho-chi-minh-city","hidden","flexible","practice",["running","cycling"],"","An","","{}",null,"{}",
      JSON.stringify({cycling:[cycling]}),null,
    ]),"saved");
    assert.deepEqual((await selectedSports()).sort(),["cycling","running"]);
    assert.deepEqual(await rpc("my_sport_domains"),{cycling:[cycling],running:[]});
    await db.exec("reset role");
    assert.equal((await db.query("select status from sportmap.participations where player_id=$1 and game_id='v6-top'",[actor])).rows[0].status,"confirmed");
    await db.exec(await readFile(new URL("../../../supabase/rollback/20261121000100_v6_profile_preferences.sql",import.meta.url),"utf8"));
    await as(actor);
    assert.equal(await rpc("v6_my_preferences"),null);
    assert.equal((await rpc("my_player_details")).display_name,"An");
    await db.exec("reset role");
    assert.equal((await db.query("select count(*)::int value from sportmap.v6_preferences")).rows[0].value,1);
  } finally {
    await db.close();
  }
});

test("V6 ranks a comparable scoped rating and keeps missing or incomparable ratings neutral", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  const player = randomUUID(), host = randomUUID();
  await db.query("insert into auth.users(id) values($1),($2)",[player,host]);
  await db.query("insert into sportmap.player_profiles(user_id,city_id,display_name) values($1,'ho-chi-minh-city','QA')",[player]);
  await db.query("insert into sportmap.player_sports(user_id,sport_id) values($1,'pickleball')",[player]);
  await db.exec("update sportmap.v6_capability set enabled=true");
  const brief = {pickleball:{version:1,mode:"fixed",courts:["Sân"],cover:"unknown",program:"social",
    equipment:"bring",scoring:"host-rule-v1",changeEnds:"host-rule",partial:false,acceptsNr:false,
    ratingType:"mixed-doubles",teamRule:{mode:"host-review",minimum:3000,maximum:4500,teamMeasure:"average",teamMaximum:4000}}};
  await db.exec("insert into sportmap.session_capacity values('sample-pickleball-doubles',4,4,true,'test'::bytea)");
  const assessment = {...emptyAssessment("pickleball"),formatId:"doubles"};
  await db.query("update sportmap.games set brief=$1,host_user_id=$2,sport_domain=$3,starts_at=now()+interval '1 hour' where id='sample-pickleball-doubles'",
    [JSON.stringify(brief), host, JSON.stringify(assessment)]);
  await db.query("insert into sportmap.pickleball_ratings(user_id,rating_type,value_milli,version) values($1,'gender-doubles',3600,1)",[player]);
  async function rank() {
    return db.transaction(async tx => {
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[player]);
      await tx.exec("set local role authenticated");
      const {rows:[{value:context}]} = await tx.query("select public.sportmap_v6_recommendation_context() value");
      const {rows:[{value}]} = await tx.query("select public.sportmap_v6_recommendations('VN',$1,now()) value",[context.revision]);
      assert.equal(value.status,"ok");
      return value.results.find(item => item.id==="sample-pickleball-doubles").rank;
    });
  }
  const neutral = await rank();
  await db.query("insert into sportmap.pickleball_ratings(user_id,rating_type,value_milli,version) values($1,'mixed-doubles',null,1)",[player]);
  assert.equal(await rank(),neutral);
  await db.query("update sportmap.pickleball_ratings set value_milli=4800,version=2 where user_id=$1 and rating_type='mixed-doubles'",[player]);
  assert.equal(await rank(),neutral-3);
  await db.query("update sportmap.pickleball_ratings set value_milli=3500,version=3 where user_id=$1 and rating_type='mixed-doubles'",[player]);
  assert.equal(await rank(),neutral+5);
});
