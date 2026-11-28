import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {after,before,test} from "node:test";
import {initializeDatabase,newDatabase} from "./fixtures/db.mjs";
import {PgDialect} from "drizzle-orm/pg-core";
import {discoveryPlacesQuery} from "../src/modules/map/discovery-query.ts";

const db=newDatabase();before(()=>initializeDatabase(db));after(()=>db.close());
const hash="a".repeat(64);let sequence=9000000;
async function candidate() {
  const key="osm:node/"+(sequence++);
  await db.query(`insert into sportmap.venue_import_candidates(source_key,country_code,source_url,source_name,aliases,sport_ids,point,geometry_method,source_version,source_updated_at,extract_at,access_tag,locality,snapshot_hash)
    values($1,'VN',$2,'Nguồn sân thử','[]',array['badminton'],extensions.st_setsrid(extensions.st_makepoint(106.74,10.81),4326),'point',1,now(),now(),'yes','{}',$3)`,[key,"https://www.openstreetmap.org/"+key.slice(4),hash]);
  return key;
}
function details(name="Cơ sở kiểm thử "+sequence) {return {name,area:"Khu vực thử",city_id:"ho-chi-minh-city",longitude:106.74,latitude:10.81,
  public_access_confirmed:true,operator:"fixture-operator",evidence_url:"https://example.org/test-facility",note:"Fixture kiểm chứng luồng duyệt, không phải sân thật.",aliases:["Tên cũ kiểm thử"]};}
async function review(key,decision="approve",input=details(),expected=hash) {
  return (await db.query("select sportmap.review_venue_candidate($1,$2,$3,$4::jsonb) as result",[key,expected,decision,JSON.stringify(input)])).rows[0].result;
}
async function count(key) {return (await db.query("select count(*)::int as n from sportmap.venue_public_sources where source_key=$1",[key])).rows[0].n;}

test("only a DB operator reviews venues; pending sources never enter public search",async()=>{
  const key=await candidate();
  for(const role of ["anon","authenticated","sportmap_discovery_reader"]) {
    await db.exec("set role "+role);
    try {
      await assert.rejects(review(key),/permission denied/);
      await assert.rejects(db.query("select * from sportmap.venue_review_history"),/permission denied/);
      await assert.rejects(db.query("select * from sportmap.venue_import_candidates"),/permission denied/);
      if(role==="sportmap_discovery_reader") assert.equal(await count(key),0);
    } finally {await db.exec("reset role");}
  }
});

test("review validates freshness, public access, evidence, region and aliases before atomic promotion",async()=>{
  const key=await candidate(),input=details();
  assert.equal(await review(key,"approve",input,"b".repeat(64)),"stale");
  for(const patch of [{public_access_confirmed:false},{evidence_url:"http://example.org/"},{city_id:"ha-noi"},{longitude:105},
    {name:"Sân 0901234567"},{aliases:["Gọi 0901234567"]},{note:"too short"},{unexpected:true}]) {
    assert.equal(await review(key,"approve",{...input,...patch}),"invalid");
    assert.equal(await count(key),0);
  }
  await db.query("update sportmap.venue_import_candidates set extract_at=now()-interval '31 days' where source_key=$1",[key]);
  assert.equal(await review(key,"approve",input),"invalid");
  await db.query("update sportmap.venue_import_candidates set extract_at=now() where source_key=$1",[key]);
  await db.exec("begin");assert.equal(await review(key,"approve",input),"approved");await db.exec("rollback");
  assert.equal(await count(key),0,"dry-run rolls back publication and audit");
  assert.equal(await review(key,"approve",input),"approved");
  assert.equal(await review(key,"approve",input),"approved");
  assert.equal(await count(key),1,"retries retain one venue/source");
  await db.exec("set role sportmap_discovery_reader");
  try {
    const query=new PgDialect().sqlToQuery(discoveryPlacesQuery("VN", ["ten", "cu", "kiem", "thu"]));
    const places=(await db.query(query.sql,query.params)).rows;
    const matches=places;
    assert.equal(matches.length,1);assert.equal(matches[0].label.includes(input.name),true);
    const [source]=(await db.query("select * from sportmap.venue_public_sources where source_key=$1",[key])).rows;
    assert.equal(source.licence,"ODbL-1.0");assert.ok(!("note" in source));assert.ok(!("operator_label" in source));
  } finally {await db.exec("reset role");}
  const duplicate=await candidate();
  assert.equal(await review(duplicate,"approve",input),"duplicate");assert.equal(await count(duplicate),0);
});

test("source updates invalidate publication; active games prevent silent relocation; rejection withdraws venue",async()=>{
  const key=await candidate(),input=details();
  assert.equal(await review(key,"approve",input),"approved");
  const [source]=(await db.query("select venue_id from sportmap.venue_public_sources where source_key=$1",[key])).rows;
  await db.query("insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status) values($1,'badminton',$2,'Test','Test',now()+interval '1 day',2,'all',0,'open')",[randomUUID(),source.venue_id]);
  await db.query("update sportmap.venue_import_candidates set snapshot_hash=$2,source_version=2,review_status='pending' where source_key=$1",[key,"b".repeat(64)]);
  const [state]=(await db.query("select is_public from sportmap.venues where id=$1",[source.venue_id])).rows;
  assert.equal(state.is_public,false);
  assert.equal(await review(key,"approve",input),"stale");
  assert.equal(await review(key,"approve",{...input,longitude:106.7401},"b".repeat(64)),"in_use");
  assert.equal(await review(key,"approve",input,"b".repeat(64)),"approved");
  assert.equal(await review(key,"reject",input,"b".repeat(64)),"rejected");
  await db.exec("set role sportmap_discovery_reader");
  try {assert.equal(await count(key),0);} finally {await db.exec("reset role");}
});

test("four skill bands round-trip through create/profile/discovery while old levels keep their meaning",async()=>{
  const id=randomUUID();await db.query("insert into auth.users(id) values($1)",[id]);
  const rows=(await db.query("select skill_levels from sportmap.sports")).rows;
  for(const row of rows) assert.deepEqual(row.skill_levels,["beginner","intermediate","advanced","competitive"]);
  await db.exec("set role authenticated");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
  try {
    for(const level of ["beginner","intermediate","advanced","competitive"]) {
      const request=randomUUID();
      const result=await db.query(`select public.sportmap_create_game($1,'badminton','sample-thao-dien',(now() at time zone 'Asia/Ho_Chi_Minh')+interval '1 day',2,$2) as result`,[request,level]);
      assert.equal(result.rows[0].result,"created");
      const profile=await db.query("select public.sportmap_update_player_profile('ho-chi-minh-city',false,'weekend','social',array['badminton'],'','Minh','', $1::jsonb) as result",[JSON.stringify({badminton:level})]);
      assert.equal(profile.rows[0].result,"saved");
      assert.equal((await db.query("select public.sportmap_my_player_details() as details")).rows[0].details.levels.badminton,level);

    }
    const invalid=await db.query("select public.sportmap_create_game($1,'badminton','sample-thao-dien',(now() at time zone 'Asia/Ho_Chi_Minh')+interval '1 day',2,'invented') as result",[randomUUID()]);
    assert.equal(invalid.rows[0].result,"invalid");
  } finally {await db.exec("reset role");}
  assert.equal((await db.query("select count(*)::int as n from sportmap.games where host_user_id=$1 and fee_minor<>0",[id])).rows[0].n,0);
});
