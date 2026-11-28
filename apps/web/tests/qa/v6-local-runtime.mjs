import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {createServer} from "node:net";
import {once} from "node:events";
import {readFile} from "node:fs/promises";
import {resolve,dirname} from "node:path";
import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";
import {setTimeout as delay} from "node:timers/promises";
import {createClient} from "@supabase/supabase-js";
import postgres from "postgres";
import {startAAWorkerRuntime} from "../fixtures/aa-worker-runtime.mjs";
import {importSearchRegions} from "../../scripts/import-search-regions.mjs";

const root = new URL("../../../../",import.meta.url);
const windowsSafeHome = new URL("../../",import.meta.url);
export const appDirectory = fileURLToPath(windowsSafeHome);
const testTag = randomBytes(4).toString("hex");
const fixtureName = process.env.SPORTMAP_V6_RUNTIME ?? "next";
assert.ok(["next","workerd"].includes(fixtureName));

async function availableOrigin() {
  const server = createServer();
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const origin = "http://127.0.0.1:"+server.address().port;
  await new Promise((resolve,reject) => server.close(error=>error?reject(error):resolve()));
  return origin;
}

function loopback(value, protocols) {
  const url = new URL(value);
  assert.ok(protocols.includes(url.protocol) && url.hostname==="127.0.0.1" && url.port,"QA requires loopback");
  return url;
}

export async function createV6LocalFixture() {
  const path = process.env.SPORTMAP_V6_STACK_STATUS;
  assert.ok(path && /\/sportmap-v6-stack\.[^/]+\/status\.json$/.test(path),"Use the dedicated SportMap V6 stack");
  const status = JSON.parse(await readFile(path,"utf8"));
  const project=(await readFile(resolve(dirname(path),"project"),"utf8")).trim();
  assert.match(project,/^sportmap-v6-\d+$/);
  const provider = loopback(status.API_URL,["http:"]);
  const connection = loopback(status.DB_URL,["postgresql:","postgres:"]);
  assert.match(status.PUBLISHABLE_KEY,/^sb_publishable_/);
  assert.match(status.SECRET_KEY,/^sb_secret_/);
  const client = createClient(provider.origin,status.SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  const db = postgres(connection.href,{max:3,prepare:false,fetch_types:false});
  const reader = "sportmap_v6_qa_" + testTag;
  const readerPassword = randomBytes(24).toString("hex");
  const secret = randomBytes(36).toString("hex");
  let close = () => Promise.resolve();
  try {
    const [migration] = await db`select max(version) as version from supabase_migrations.schema_migrations`;
    assert.equal(migration.version,"20261124000100");
    const [region] = await db`select count(*)::int n from sportmap.search_regions`;
    if (!region.n) await importSearchRegions({
      query:async(query,args=[])=>({rows:await db.unsafe(query,args)}),exec:query=>db.unsafe(query).simple(),
    },fileURLToPath(new URL(".local/qa/ux-v3/source/regions.ndjson",root)),{writeCities:true,withFamiliar:true});
    await db.unsafe(`create role "${reader}" login password '${readerPassword}' in role sportmap_discovery_reader;
      alter role "${reader}" set default_transaction_read_only=on;
      alter role "${reader}" set statement_timeout='5s'`).simple();
    await db`update sportmap.v6_capability set enabled=true,live_enabled=true,feedback_enabled=true,
      feedback_ingest_hash=sha256(convert_to(${secret}::text,'UTF8'))`;
    await db`update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true`;
    await db`update sportmap.countries set session_locations_enabled=true,core_features_enabled=true,
      sport_groups_enabled=true,game_chat_enabled=true,game_inbox_enabled=true where code='VN'`;
    const password = randomBytes(18).toString("hex");
    const accounts = {};
    for (const role of ["admin","player","other","legacy","deferred"]) {
      const email = `v6-${role}-${testTag}@example.test`;
      const response = await client.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{qa_project:project}});
      assert.ok(response.data.user && !response.error,"Synthetic login provisioning failed");
      accounts[role] = {email,password,id:response.data.user.id};
    }
    await db`insert into sportmap.administrators(user_id) values (${accounts.admin.id})`;
    await db.begin(async tx => {
      await tx`select set_config('request.jwt.claim.sub',${accounts.legacy.id},true)`;
      const [saved] = await tx`select public.sportmap_save_discovery_profile_v5('ho-chi-minh-city','hidden','weekend','practice',
        array['badminton'],'','Người chơi V5','','{}',null,'{}','{}',null) as status`;
      assert.equal(saved.status,"saved");
    });
    const ids = {badminton:"v6-doubles-"+testTag, tennis:"v6-rally-"+testTag};
    await db`insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
      values (${ids.badminton},'badminton','sample-thao-dien','Đánh đôi sau giờ làm','After-work doubles',now()+interval '1 day',3,'all',0,'open',${accounts.admin.id}),
        (${ids.tennis},'tennis','sample-binh-thanh','Rally cuối tuần','Weekend rally',now()+interval '2 day',2,'all',0,'open',${accounts.admin.id})`;
    const readerUrl = new URL(connection);
    readerUrl.username = reader;
    readerUrl.password = readerPassword;
    const base = {
      DISCOVERY_SOURCE:"database",DISCOVERY_COUNTRY_CODE:"VN",SPORTMAP_PILOT:"true",SPORTMAP_AUTH_ENABLED:"true",
      SPORTMAP_AA_ENABLED:"true",SPORTMAP_SESSION_LOCATIONS_ENABLED:"true",SPORTMAP_GROUPS_ENABLED:"true",
      SPORTMAP_DISCOVERY_V2_ENABLED:"true",DISCOVERY_WAITLIST_ENABLED:"true",
      SPORTMAP_V6_APP_VERSION:"v6-local-"+testTag,SPORTMAP_V6_ENABLED:"true",SPORTMAP_V6_LIVE_ENABLED:"true",
      SPORTMAP_V6_LIVE_TRANSPORT:process.env.SPORTMAP_V6_LIVE_TRANSPORT ?? "stream",
      SPORTMAP_V6_FEEDBACK_ENABLED:"true",SPORTMAP_V6_FEEDBACK_SECRET:secret,
      SUPABASE_URL:provider.origin,SUPABASE_PUBLISHABLE_KEY:status.PUBLISHABLE_KEY,DATABASE_URL:readerUrl.href,
    };
    const origin = await availableOrigin();
    const baseline = process.env.SPORTMAP_V6_BASELINE_WEB;
    let baselineOrigin;
    const serverClosers = [];
    close = async () => { await Promise.all(serverClosers.map(fn=>fn())); };
    function next(web, address, env) {
      const child = spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",new URL(address).port],
        {cwd:web,env:{...process.env,...env,APP_ORIGIN:address},stdio:["ignore","pipe","pipe"]});
      let output="";
      for (const stream of [child.stdout,child.stderr]) stream.on("data",chunk=>{ output=(output+chunk).slice(-14000); });
      serverClosers.push(async()=>{ if (child.exitCode===null && child.signalCode===null) {child.kill("SIGTERM");await once(child,"exit");} });
      return () => output.replaceAll(secret,"[fixture secret]");
    }
    const version = process.env.SPORTMAP_V6_SOURCE ?? "worktree";
    let diagnostic=()=>"";
    if (fixtureName==="workerd") {
      let output = "";
      let writeAfterCancel = false;
      const worker = await startAAWorkerRuntime({origin,providerUrl:provider.origin,databaseAddress:connection.host,
        databaseUsername:reader,databasePassword:readerPassword,
        localVars:Object.fromEntries(Object.entries(base).filter(([key])=>key!=="DATABASE_URL")),
        onOutput:chunk=>{
          output=(output+chunk).slice(-12000);
          writeAfterCancel ||= output.includes("Unable to enqueue");
        }});
      diagnostic=()=> (writeAfterCancel?"Unable to enqueue observed in Worker\n":"")+output.replaceAll(secret,"[fixture secret]");
      serverClosers.push(worker.close);
    } else diagnostic=next(appDirectory,origin,base);
    if (baseline) {
      baselineOrigin=await availableOrigin();
      next(baseline,baselineOrigin,{...base,SPORTMAP_V6_ENABLED:"false",SPORTMAP_V6_LIVE_ENABLED:"false",SPORTMAP_V6_FEEDBACK_ENABLED:"false"});
    }
    for (const address of [origin,baselineOrigin].filter(Boolean)) {
      for (let retry=0;;retry++) {
        if (await fetch(address+"/login",{signal:AbortSignal.timeout(2000)}).then(response=>response.ok,()=>false)) break;
        assert.ok(retry<80,"Local V6 server did not start");
        await delay(150);
      }
    }
    return {origin,baselineOrigin,version,fixtureName,accounts,db,ids,tag:testTag,diagnostic,
      async close() {
        try {
          await close();
          await db`delete from sportmap.games where id in (${ids.badminton},${ids.tennis})`;
        } finally {await db.end({timeout:1});}
      }};
  } catch (error) {
    await close();
    await db.end({timeout:1});
    throw error;
  }
}

export async function localBuildId(origin) {
  const page = await fetch(origin+"/login");
  const html = await page.text();
  const match = /"b":"([A-Za-z0-9_-]{10,80})"/.exec(html.replaceAll('\\"','"'));
  assert.ok(match,"The served page must carry its build ID");
  return match[1];
}
