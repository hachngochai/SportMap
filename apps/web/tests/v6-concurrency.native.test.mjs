import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createAARealPostgres} from "./fixtures/aa-postgres-runtime.mjs";
import {initializeDatabase} from "./fixtures/db.mjs";
import postgres from "postgres";

test("Concurrent V6 onboarding and feedback retries commit once with a dedicated Postgres server",{timeout:90000},async t=>{
  const {engine,server}=await createAARealPostgres(t);
  await initializeDatabase(engine);
  const actor=randomUUID(), ticket=randomUUID(), ingest="v6-native-qa-synthetic-fixture-only";
  await engine.query("insert into auth.users(id) values($1)",[actor]);
  await engine.exec("update sportmap.aa_capability set ready=true,profile_policy=true");
  await engine.query("update sportmap.v6_capability set enabled=true,feedback_enabled=true,feedback_ingest_hash=sha256(convert_to($1,'UTF8'))",[ingest]);
  const url=new URL("postgres://postgres@"+server.getServerConn()+"/postgres?sslmode=disable");
  url.password="local-fixture-only";
  const connections=[postgres(url.href,{max:1}),postgres(url.href,{max:1})];
  t.after(async()=>{await Promise.all(connections.map(connection=>connection.end({timeout:1})));});
  const as=(connection,query,values)=>connection.begin(async tx=>{
    await tx.unsafe("set local role authenticated");
    await tx`select set_config('request.jwt.claim.sub',${actor},true)`;
    return (await tx.unsafe(query,values))[0].value;
  });
  const kickoff=randomUUID();
  const identity=JSON.stringify({name:"Người chơi V6",sports:["badminton"]});
  const step="select public.sportmap_v6_save_onboarding(0,$1,'sports',$2::text::jsonb) value";
  const states=await Promise.all(connections.map(connection=>as(connection,step,[kickoff,identity])));
  assert.equal(states[0].step,2);
  assert.deepEqual(states[0],states[1]);
  assert.deepEqual(await as(connections[0],step,[randomUUID(),identity]),{error:"conflict"});
  const context=JSON.stringify({route:"/",version:"v6-local",palette:"emerald",device:"mobile"});
  const write="select public.sportmap_v6_submit_feedback($1,$2,null,'Nhận góp ý thử đồng thời.',null,false,null,$3::text::jsonb,null) value";
  assert.deepEqual(await Promise.all(connections.map(connection=>as(connection,write,[ingest,ticket,context]))),["saved","saved"]);
  assert.equal((await engine.query("select count(*)::int n from sportmap.v6_feedback")).rows[0].n,1);
  assert.equal((await engine.query("select submissions from sportmap.v6_feedback_limits")).rows[0].submissions,1);
});
