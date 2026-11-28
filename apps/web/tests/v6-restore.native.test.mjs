import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {readFile} from "node:fs/promises";
import {initializeDatabase} from "./fixtures/db.mjs";
import {createAARealPostgres,restoreFixtureDatabase} from "./fixtures/aa-postgres-runtime.mjs";

async function scalar(db,sql,params=[]) {
  return (await db.query(sql,params)).rows[0].value;
}
async function signIn(db,actor) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
    [actor,JSON.stringify({session_id:actor})]);
  await db.exec("set role authenticated");
}

test("V6 restore keeps private drafts, appearance, feedback image and audit through capability rollback",{timeout:120000},async t=>{
  const source=await createAARealPostgres(t);
  const target=await createAARealPostgres(t);
  const db=source.engine, restored=target.engine;
  await initializeDatabase(db);
  const member=randomUUID(),other=randomUUID(),admin=randomUUID(),ticket=randomUUID();
  const key="local-restore-feedback-fixture";
  const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgZGIGAAAOAAfXb+R4AAAAAElFTkSuQmCC";
  await db.query("insert into auth.users(id,email) values($1,'restore-member@example.test'),($2,'restore-other@example.test'),($3,'restore-admin@example.test')",[member,other,admin]);
  await db.query("insert into sportmap.administrators(user_id) values($1)",[admin]);
  await db.query("insert into auth.sessions(id,user_id) values($1,$1)",[admin]);
  await db.exec("update sportmap.aa_capability set ready=true,profile_policy=true");
  await db.query("update sportmap.v6_capability set enabled=true,feedback_enabled=true,feedback_ingest_hash=sha256(convert_to($1,'UTF8'))",[key]);
  await signIn(db,member);
  const draft=await scalar(db,"select public.sportmap_v6_save_onboarding(0,$1,'sports',$2::text::jsonb) value",
    [randomUUID(),JSON.stringify({name:"Người chơi thử phục hồi",sports:["badminton"]})]);
  assert.equal(draft.step,2,JSON.stringify(draft));
  assert.equal(await scalar(db,"select public.sportmap_v6_save_appearance('mint','dark','reduced',true,0) value"),"saved");
  assert.equal(await scalar(db,"select public.sportmap_v6_submit_feedback($1,$2,null,'Góp ý thử phục hồi','idea',false,null,$3::text::jsonb,$4) value",
    [key,ticket,JSON.stringify({route:"/settings",version:"native-restore",palette:"mint",device:"mobile"}),png]),"saved");
  await signIn(db,admin);
  assert.equal(await scalar(db,"select public.sportmap_v6_triage_feedback($1,0,'in_progress',$2,array['settings'],null,'Ghi chú nội bộ','Đã nhận góp ý') value",
    [ticket,admin]),"saved");
  await db.exec("reset role");

  const rollback=await readFile(new URL("../../../supabase/rollback/20261121000100_v6_profile_preferences.sql",import.meta.url),"utf8");
  await db.exec(rollback);
  await restoreFixtureDatabase(source,target);
  await signIn(restored,member);
  const imageSql="select public.sportmap_v6_feedback_image($1) value";
  assert.equal(await scalar(restored,imageSql,[ticket]),null,"Rollback hides the image while capabilities are off");
  await restored.exec("reset role");
  await restored.exec("update sportmap.v6_capability set enabled=true,feedback_enabled=true");
  await signIn(restored,member);
  assert.equal((await scalar(restored,"select public.sportmap_v6_my_onboarding() value")).draft.name,"Người chơi thử phục hồi");
  const appearance=await scalar(restored,"select public.sportmap_v6_my_preferences() value");
  assert.equal(appearance.palette,"mint");
  assert.equal(appearance.theme,"dark");
  assert.equal(appearance.motion,"reduced");
  assert.equal(appearance.mascotHidden,true);
  assert.equal((await scalar(restored,imageSql,[ticket])).replaceAll(/\s/g,""),png);
  const listSql="select public.sportmap_v6_feedback_list($1,null,$2) value";
  const [own]=(await scalar(restored,listSql,[false,ticket])).rows;
  assert.equal(own.reply,"Đã nhận góp ý");
  assert.doesNotMatch(JSON.stringify(own),/Ghi chú nội bộ/);
  await signIn(restored,other);
  assert.equal(await scalar(restored,imageSql,[ticket]),null);
  assert.equal((await scalar(restored,listSql,[false,ticket])).rows.length,0);
  await signIn(restored,admin);
  const [audited]=(await scalar(restored,listSql,[true,ticket])).rows;
  assert.equal(audited.audit[0].note,"Ghi chú nội bộ");
  await assert.rejects(restored.query("select png from sportmap.v6_feedback_images"),/permission denied/);
});
