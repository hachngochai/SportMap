import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {readFile} from "node:fs/promises";
import {deflateSync} from "node:zlib";
import worker from "../cloudflare-worker.mjs";
import {initializeDatabase, newDatabase} from "./fixtures/db.mjs";
import {latestLivePacket,liveScopeForPath,liveScopeSchema} from "../src/modules/live/contract.ts";
import {connectLive,retryLiveDelay,snapshotInterval} from "../src/modules/live/transport.ts";
import {emptyFeedback,reconcileFeedbackDraft,writeFeedbackDraft} from "../src/modules/feedback/draft.ts";
import {feedbackRoute} from "../src/modules/feedback/contract.ts";
import {sanitizeFeedbackPng} from "../src/modules/feedback/png.ts";
import {readAppearanceCookie} from "../src/modules/preferences/appearance.ts";

function chunk(kind, contents) {
  const payload = Buffer.concat([Buffer.from(kind),contents]);
  let crc = 0xffffffff;
  for (const byte of payload) {
    crc ^= byte;
    for (let index=0;index<8;index++) crc = crc&1 ? (crc>>>1)^0xedb88320 : crc>>>1;
  }
  const envelope = Buffer.alloc(payload.length+8);
  envelope.writeUInt32BE(contents.length,0);
  payload.copy(envelope,4);
  envelope.writeUInt32BE((crc^0xffffffff)>>>0,envelope.length-4);
  return envelope;
}
function png(pixels, ancillary = []) {
  const header = Buffer.from("00000001000000010802000000","hex");
  return Buffer.concat([Buffer.from("89504e470d0a1a0a","hex"),chunk("IHDR",header),...ancillary,
    chunk("IDAT",deflateSync(pixels)),chunk("IEND",Buffer.alloc(0))]);
}

test("Feedback strips PNG metadata, bounds pixels and removes exact route identifiers", async () => {
  const exif = chunk("eXIf",Buffer.from("private metadata"));
  const text = chunk("tEXt",Buffer.from("comment\x00private"));
  const pixels = Buffer.from([0,17,192,44]);
  const clean = await sanitizeFeedbackPng(png(pixels,[exif,text]));
  assert.deepEqual(Buffer.from(clean),png(pixels));
  await assert.rejects(sanitizeFeedbackPng(png(Buffer.alloc(20000))),/decoded budget/);
  await assert.rejects(sanitizeFeedbackPng(png(Buffer.from([5,17,192,44]))),/Invalid PNG filter/);
  await assert.rejects(sanitizeFeedbackPng(Buffer.concat([png(pixels),Buffer.from("extra")])),/Invalid end/);
  await assert.rejects(sanitizeFeedbackPng(Buffer.from("this is not a PNG")),/Invalid PNG/);
  assert.equal(feedbackRoute("/players/chat/secret?token=xyz#x"),"/players/chat");
  assert.equal(feedbackRoute("/games/private-game/join?ref=pdf"),"/games/join");
  assert.equal(feedbackRoute("/api/feedback/private/image"),"/other");
  assert.equal(feedbackRoute("/?pin=exact"),"/");
});

test("Live transport discards duplicates and stale packets and bounds fallback", () => {
  const id = randomUUID(), nextId=randomUUID();
  const packet = (seq, observedAt, key=id) => ({id:key,seq,value:{status:"ok",observedAt}});
  assert.equal(latestLivePacket(packet(2,100),packet(2,100)),false);
  assert.equal(latestLivePacket(packet(2,100),packet(1,95)),false);
  assert.equal(latestLivePacket(packet(2,100),packet(3,101)),true);
  assert.equal(latestLivePacket(packet(2,100),packet(1,99,nextId)),false);
  assert.equal(latestLivePacket(packet(2,100),packet(1,103,nextId)),true);
  assert.equal(latestLivePacket(packet(2,100),{id:nextId,seq:1,value:{status:"session"}}),true);
  const invalid = {id,seq:1,value:{status:"invalid"}};
  for (const status of ["session","disabled"]) {
    assert.equal(latestLivePacket(invalid,{id:nextId,seq:1,value:{status}}),true);
  }
  assert.ok(retryLiveDelay(100,true,.999)<30_000);
  assert.equal(snapshotInterval("home"),15_000);
  assert.equal(snapshotInterval("session"),30_000);
  assert.equal(snapshotInterval("game-chat"),5_000);
  assert.equal(snapshotInterval("direct-chat"),5_000);
  assert.equal(liveScopeForPath("/games/qa/chat",[]).scope,"game-chat");
  assert.equal(liveScopeSchema.safeParse({scope:"home",target:null,cards:["x","x"]}).success,false);
  assert.equal(liveScopeSchema.safeParse({scope:"activity",target:null,cards:["x"]}).success,false);
  assert.equal(readAppearanceCookie("mint.system.reduced.1").mascotHidden,true);
  assert.equal(readAppearanceCookie("mint.system.reduced.1.extra"),null);
});

test("Live accepts coalesced packets and releases stalled polls on deadline or navigation", async t => {
  const line=JSON.stringify({id:randomUUID(),seq:1,value:{status:"session"}})+"\n";
  const scope={scope:"home",target:null,cards:[]};
  const parent=new AbortController();
  const fetchStub=t.mock.method(globalThis,"fetch",async () => new Response(line.repeat(1000),{
    headers:{"content-type":"application/x-ndjson"},
  }));
  let count=0;
  await connectLive(scope,parent.signal,()=>count++,true);
  assert.equal(count,1000);
  fetchStub.mock.mockImplementation(async () => new Response("x".repeat(65537)+"\n",{
    headers:{"content-type":"application/x-ndjson"},
  }));
  await assert.rejects(connectLive(scope,parent.signal,()=>{},true),/Oversized/);
  fetchStub.mock.mockImplementation(async () => new Response(Uint8Array.of(0xe1,0xbb),{
    headers:{"content-type":"application/x-ndjson"},
  }));
  await assert.rejects(connectLive(scope,parent.signal,()=>{},true),TypeError);
  t.mock.timers.enable({apis:["setTimeout"]});
  fetchStub.mock.mockImplementation((_url,{signal}) => new Promise((_resolve,reject) => {
    signal.addEventListener("abort",()=>reject(signal.reason),{once:true});
  }));
  const timeout=connectLive(scope,parent.signal,()=>{},false);
  t.mock.timers.tick(12_000);
  await assert.rejects(timeout,{name:"AbortError"});
  const navigating=connectLive(scope,parent.signal,()=>{},true);
  parent.abort();
  await assert.rejects(navigating,{name:"AbortError"});
});


test("Worker preserves guest query context and applies security headers to early responses", async () => {
  const origin = "https://sportmap.example.test";
  const env = {
    APP_ORIGIN:origin, DISCOVERY_SOURCE:"database", SPORTMAP_RUNTIME:"cloudflare", SPORTMAP_PILOT:"true",
    SPORTMAP_DB:{}, SPORTMAP_AUTH_ENABLED:"true", SUPABASE_URL:"https://auth.example.test",
    SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test", SPORTMAP_V6_ENABLED:"true", SPORTMAP_V6_LIVE_ENABLED:"true",
    SPORTMAP_SEARCH_LIMIT:{limit:async () => ({success:true})},
  };
  for (const path of ["/players?sport=badminton","/account/edit?from=players","/admin/feedback",
    "/onboarding?next=%2F","/intents?sport=badminton","/groups?kind=team"]) {
    const response = await worker.fetch(new Request(origin+path),env,{});
    assert.equal(response.status,307);
    assert.equal(new URL(response.headers.get("location")).searchParams.get("next"),path);
    assert.match(response.headers.get("cache-control"),/private, no-store/);
    assert.equal(response.headers.get("x-frame-options"),"DENY");
    assert.match(response.headers.get("content-security-policy"),/frame-ancestors 'none'/);
  }
  const response = await worker.fetch(new Request(origin+"/api/live",{
    method:"POST", headers:{Origin:origin},body:'{"scope":"session","target":null,"cards":[]}',
  }),env,{});
  assert.equal(response.status,401);
  assert.equal(response.headers.get("x-content-type-options"),"nosniff");
  assert.match(response.headers.get("cache-control"),/private, no-store/);
});

test("Worker sends refreshed cookies before streaming and pins the access token across reads", async t => {
  const origin = "https://sportmap.example.test", auth = "https://auth.example.test";
  const env = {
    APP_ORIGIN:origin, DISCOVERY_SOURCE:"database", SPORTMAP_RUNTIME:"cloudflare", SPORTMAP_PILOT:"true",
    SPORTMAP_DB:{}, SPORTMAP_AUTH_ENABLED:"true", SUPABASE_URL:auth, SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test",
    SPORTMAP_V6_ENABLED:"true", SPORTMAP_V6_LIVE_ENABLED:"true",
    SPORTMAP_SEARCH_LIMIT:{limit:async () => ({success:true})},
  };
  const expired = {access_token:"expired",refresh_token:"before",expires_at:1};
  const cookie = "sportmap-auth=base64-" + Buffer.from(JSON.stringify(expired)).toString("base64url");
  let refreshes = 0, reads = 0;
  t.mock.method(globalThis,"fetch",async (input,options) => {
    const url = new URL(input);
    if (url.href === auth+"/auth/v1/token?grant_type=refresh_token") {
      refreshes++;
      return Response.json({access_token:"snapshot-token",refresh_token:"after",expires_in:5,
        token_type:"bearer",user:{id:randomUUID()}});
    }
    assert.equal(url.href,auth+"/rest/v1/rpc/sportmap_v6_live_snapshot");
    assert.equal(new Headers(options.headers).get("authorization"),"Bearer snapshot-token");
    reads++;
    return reads === 1 ? Response.json({status:"ok",observedAt:1,unread:0,access:true,revision:null,
      rights:null,latest:null,inbox:null,catalog:null,slots:null}) : Response.json({status:"session"});
  });
  const response = await worker.fetch(new Request(origin+"/api/live",{
    method:"POST",headers:{Origin:origin,Cookie:cookie,"x-sportmap-live":"stream"},
    body:'{"scope":"inbox","target":null,"cards":[]}',
  }),env,{});
  assert.equal(response.status,200);
  assert.match(response.headers.get("content-type"),/ndjson/);
  assert.ok(response.headers.getSetCookie().some(value => value.startsWith("sportmap-auth=") && /HttpOnly/i.test(value)));
  assert.deepEqual((await response.text()).trim().split("\n").map(line => JSON.parse(line).value.status),["ok","session"]);
  assert.equal(refreshes,1);
  assert.equal(reads,2);
});

test("Feedback recovers legacy drafts and clears malformed or cross-session retries", t => {
  const store=new Map();
  const previous=Object.getOwnPropertyDescriptor(globalThis,"sessionStorage");
  Object.defineProperty(globalThis,"sessionStorage",{configurable:true,value:{
    getItem:key=>store.get(key)??null,removeItem:key=>store.delete(key),setItem:(key,value)=>store.set(key,value),
  }});
  t.after(()=>{if(previous)Object.defineProperty(globalThis,"sessionStorage",previous);else delete globalThis.sessionStorage;});
  const boundary=randomUUID(), key="sportmap-v6-feedback";
  store.set(key,JSON.stringify({boundary,draft:{message:"Chưa gửi"}}));
  assert.deepEqual(reconcileFeedbackDraft(boundary),{...emptyFeedback,message:"Chưa gửi"});
  store.set(key,JSON.stringify({boundary,draft:{message:42}}));
  assert.deepEqual(reconcileFeedbackDraft(boundary),emptyFeedback);
  assert.equal(store.size,0);
  const attempt={id:randomUUID(),boundary,message:"Đang gửi",kind:null,email:null,contact:false,image:null,
    context:{route:"/",version:"test",device:"mobile",palette:"ocean"}};
  const retry={...emptyFeedback,message:attempt.message,attempt};
  writeFeedbackDraft(boundary,retry);
  assert.deepEqual(reconcileFeedbackDraft(boundary),retry);
  writeFeedbackDraft(boundary,{...retry,attempt:{...attempt,boundary:randomUUID()}});
  assert.deepEqual(reconcileFeedbackDraft(boundary),emptyFeedback);
  assert.equal(store.size,0);
});

test("Feedback intake, idempotent retry, private image/admin, audit and disable/retention", async () => {
  const db = newDatabase();
  const [author,other,operator,memberTicket,guestTicket,expiredTicket,operatorSession] = Array.from({length:7},randomUUID);
  const ingest = "synthetic-local-only-feedback-test";
  const image = Buffer.from(await sanitizeFeedbackPng(png(Buffer.from([0,1,2,3])))).toString("base64");
  const context = {route:"/games/detail",version:"v6-test",palette:"ocean",device:"mobile"};
  const network = "c".repeat(64);
  const send = (id, message, photo = null, options = {}) => rpc("v6_submit_feedback",[
    options.secret ?? ingest,id,network,message,options.kind??null,options.contact??false,options.email??null,
    JSON.stringify(options.context ?? context),photo,
  ]);
  const list = (admin = false, focus = null) => rpc("v6_feedback_list",[admin,null,focus]);
  async function as(id) {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[
      id ?? "", JSON.stringify({session_id:id === operator ? operatorSession : null}),
    ]);
    await db.exec(id ? "set role authenticated" : "set role anon");
  }
  async function rpc(name,args = []) {
    return (await db.query(`select public.sportmap_${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) value`,args)).rows[0].value;
  }
  try {
    await initializeDatabase(db);
    await db.query("insert into auth.users(id,email) values($1,'p@example.test'),($2,'other@example.test'),($3,'operator@example.test')",[author,other,operator]);
    await db.query("insert into sportmap.administrators(user_id) values($1)",[operator]);
    await db.query("insert into auth.sessions(id,user_id) values($1,$2)",[operatorSession,operator]);
    await db.query("update sportmap.v6_capability set enabled=true,feedback_enabled=true,feedback_ingest_hash=sha256(convert_to($1,'UTF8'))",[ingest]);
    await as(null);
    assert.equal(await send(guestTicket,"Guest report",null,{secret:"wrong"}),"forbidden");
    assert.equal(await send(guestTicket,"Guest report",null,{contact:true}),"invalid");
    assert.equal(await send(guestTicket,"Guest report"),"saved");
    assert.equal(await send(guestTicket,"Guest report"),"saved");
    assert.equal(await send(randomUUID(),"Other guest report"),"saved");
    assert.equal(await send(randomUUID(),"Third guest report"),"saved");
    assert.equal(await send(randomUUID(),"Fourth guest report"),"limited");
    await assert.rejects(rpc("v6_feedback_image",[guestTicket]),/permission denied/);
    await as(author);
    assert.equal(await send(memberTicket,"<img> is plain text",image,{kind:"bug",contact:true}),"saved");
    assert.equal(await send(memberTicket,"<img> is plain text",image,{kind:"bug",contact:true}),"saved");
    assert.equal(await send(memberTicket,"Different body"),"conflict");
    assert.equal(await send(expiredTicket,"Old report",null,{context:{...context,chat:"private"}}),"invalid");
    assert.equal(await send(expiredTicket,"Old report",image),"saved");
    assert.deepEqual((await list()).rows.map(row=>row.id),[expiredTicket,memberTicket]);
    assert.equal((await rpc("v6_feedback_image",[memberTicket])).replaceAll(/\s/g,""),image);
    await as(other);
    assert.equal((await list()).rows.length,0);
    assert.equal(await list(true),null);
    assert.equal(await rpc("v6_feedback_image",[memberTicket]),null);
    assert.equal(await rpc("v6_triage_feedback",[memberTicket,0,"resolved",null,[],null,null,"Other account"]),"forbidden");
    await as(operator);
    assert.equal((await list(true,memberTicket)).rows[0].contact,"p@example.test");
    assert.equal(await rpc("v6_triage_feedback",[memberTicket,0,"in_progress",operator,["games","badminton","ocean"],null,"Internal note","Đã nhận góp ý."]),"saved");
    assert.equal(await rpc("v6_triage_feedback",[memberTicket,0,"resolved",null,[],null,null,null]),"conflict");
    assert.equal(await rpc("v6_triage_feedback",[guestTicket,0,"resolved",operator,[],memberTicket,"Đã gộp.",null]),"saved");
    assert.equal(await rpc("v6_triage_feedback",[memberTicket,1,"resolved",operator,[],guestTicket,null,null]),"invalid");
    const admin = (await list(true,memberTicket)).rows[0];
    assert.equal(admin.audit[0].note,"Internal note");
    assert.equal(admin.audit[0].actor,"operator@example.test");
    await db.exec("reset role");
    await db.query("delete from auth.sessions where id=$1",[operatorSession]);
    await as(operator);
    assert.equal(await list(true,memberTicket),null);
    assert.equal(await rpc("v6_feedback_image",[memberTicket]),null);
    assert.equal(await rpc("v6_triage_feedback",[memberTicket,1,"resolved",null,[],null,null,null]),"forbidden");
    assert.equal(await rpc("v6_delete_feedback",[memberTicket,1,"Cleanup"]), "forbidden");
    await assert.rejects(rpc("purge_feedback_limits"),/permission denied/);
    await as(author);
    assert.equal(await rpc("v6_latest_feedback_update"),memberTicket);
    const own = (await list(false,memberTicket)).rows[0];
    assert.equal(own.reply,"Đã nhận góp ý.");
    assert.equal(own.status,"in_progress");
    assert.doesNotMatch(JSON.stringify(own),/Internal note|p@example.test|operator@example.test|assignedTo/);
    await db.exec("reset role");
    await db.exec("insert into sportmap.v6_feedback_limits values ('audit-fixture',now()-interval '2 days',1); set role sportmap_jobs");
    assert.equal(await rpc("purge_feedback_limits"),1);
    await db.exec("reset role");
    await db.query("update sportmap.v6_feedback set submitted_at=now()-interval '365 days' where id=$1",[expiredTicket]);
    assert.equal((await db.query("select sportmap.v6_purge_feedback(120) as removed")).rows[0].removed,1);
    assert.equal((await db.query("select count(*)::int as n from sportmap.v6_feedback_images")).rows[0].n,1);
    await db.exec(await readFile(new URL("../../../supabase/rollback/20261121000100_v6_profile_preferences.sql",import.meta.url),"utf8"));
    assert.equal((await db.query("select count(*)::int as n from sportmap.v6_feedback")).rows[0].n,4);
    await as(author);
    assert.equal(await list(),null);
    assert.equal(await rpc("v6_feedback_image",[memberTicket]),null);
  } finally { await db.close(); }
});


test("a feedback cursor survives deletion and gives legacy links a restart state", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  const author = randomUUID(), other = randomUUID();
  await db.query("insert into auth.users(id) values($1),($2)",[author,other]);
  await db.exec("update sportmap.v6_capability set enabled=true,feedback_enabled=true,feedback_ingest_hash='fixture'::bytea");
  await db.query(`
    insert into sportmap.v6_feedback(id,author,message,context,submitted_at,fingerprint)
    select gen_random_uuid(),$1,'Ticket '||i,'{}',now()-floor(i/2)*interval '1 second','test'::bytea
    from generate_series(1,27) s(i)
  `,[author]);
  const as = async id => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
    await db.exec("set role authenticated");
  };
  const list = async (before=null,stamp=null) => (await db.query(
    "select public.sportmap_v6_feedback_list_v2(false,$1,null,$2) value",[before,stamp])).rows[0].value;
  await as(author);
  const first = await list();
  assert.equal(first.rows.length,25);
  assert.equal(first.next,first.rows.at(-1).id);
  assert.equal(first.nextSubmittedAt,first.rows.at(-1).submittedAt);
  const second = await list(first.next,first.nextSubmittedAt);
  assert.equal(second.rows.length,2);
  await as(other);
  assert.equal((await list(first.next,first.nextSubmittedAt)).rows.length,0);
  await db.exec("reset role");
  const revision = async () => (await db.query("select sportmap.v6_feedback_live_revision($1) value",[author])).rows[0].value;
  const before = await revision();
  await db.query("delete from sportmap.v6_feedback where id=$1",[first.next]);
  assert.notEqual(await revision(),before);
  await as(author);
  assert.deepEqual(await list(first.next,first.nextSubmittedAt),second);
  assert.equal((await list(first.next)).cursorExpired,true);
  await db.exec("reset role");
  await db.exec(await readFile(new URL("../../../supabase/rollback/20261122000500_sportmap_audit_fixes.sql",import.meta.url),"utf8"));
  assert.equal((await db.query("select count(*)::int as n from sportmap.v6_feedback")).rows[0].n,26);
  assert.equal((await db.query("select to_regprocedure('public.sportmap_v6_feedback_list_v2(boolean,uuid,uuid,timestamptz)') value")).rows[0].value,null);
});

test("Live reads a committed snapshot, then revokes chat after seat, block or session removal", async () => {
  const db = newDatabase();
  const [member, host, outsider, session, invite, hostSession] = Array.from({length:6},randomUUID);
  const actor = async (id=member,sessionId=session) => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[
      id, JSON.stringify({sub:id,session_id:sessionId}),
    ]);
    await db.exec("set role authenticated");
  };
  const live = async (scope,target=null,cards=[]) => (await db.query(
    "select public.sportmap_v6_live_snapshot($1,$2,$3) v",[scope,target,cards])).rows[0].v;
  try {
    await initializeDatabase(db);
    await db.query("insert into auth.users(id) values($1),($2),($3)",[member,host,outsider]);
    await db.query("insert into auth.sessions(id,user_id) values($1,$2),($3,$4)",[session,member,hostSession,host]);
    await db.exec("update sportmap.v6_capability set enabled=true,live_enabled=true");
    await db.exec("update sportmap.countries set core_features_enabled=true, game_chat_enabled=true,game_inbox_enabled=true where code='VN'");
    await db.query("insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id) values('v6-live-game','badminton','sample-thao-dien','QA','QA',now()+interval '1 day',2,'all',0,'open',$1)",[host]);
    await db.query("insert into sportmap.participations(game_id,player_id,status) values('v6-live-game',$1,'confirmed')",[member]);
    await db.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status,source_game_id) values($1,$2,$3,'badminton','accepted','v6-live-game')",[invite,host,member]);
    await actor();
    const game = "v6-live-game";
    const memberRevision = (await live("game",game)).revision;
    await actor(host,hostSession);
    const hostRevision = (await live("game",game)).revision;
    await db.exec("reset role");
    await db.query("insert into sportmap.participations(game_id,player_id,status) values($1,$2,'pending')",[game,outsider]);
    await actor(host,hostSession);
    assert.notEqual((await live("game",game)).revision,hostRevision);
    await actor();
    assert.equal((await live("game",game)).revision,memberRevision);
    await db.exec("reset role");
    await db.query("update sportmap.participations set status='needs_reconfirmation',offer_expires_at=now()+interval '1 minute' where game_id=$1 and player_id=$2",[game,member]);
    await actor();
    const reconfirm = (await live("game",game)).revision;
    await db.exec("reset role");
    await db.query("update sportmap.participations set offer_expires_at=now()-interval '1 minute' where game_id=$1 and player_id=$2",[game,member]);
    await actor();
    assert.notEqual((await live("game",game)).revision,reconfirm);
    await db.exec("reset role");
    await db.query("update sportmap.participations set status='confirmed',offer_expires_at=null where game_id=$1 and player_id=$2",[game,member]);
    await actor();
    const initial = await live("game-chat","v6-live-game");
    assert.equal(initial.access,true);
    assert.equal(initial.latest,null);
    const home = await live("home",null,["v6-live-game"]);
    assert.equal(home.slots["v6-live-game"].openSlots,2);
    assert.equal((await live("activity")).status,"ok");
    await db.exec("reset role; begin");
    await db.query("insert into sportmap.game_messages(game_id,sender_id,request_id,body) values('v6-live-game',$1,$2,'rolled back')",[host,randomUUID()]);
    await db.exec("rollback");
    await actor();
    assert.equal((await live("game-chat","v6-live-game")).revision,initial.revision);
    await db.exec("reset role");
    await db.query("insert into sportmap.game_messages(game_id,sender_id,request_id,body) values('v6-live-game',$1,$2,'private payload')",[host,randomUUID()]);
    await actor();
    const updated = await live("game-chat","v6-live-game");
    assert.notEqual(updated.revision,initial.revision);
    assert.ok(updated.latest);
    assert.doesNotMatch(JSON.stringify(updated),/private payload/);
    assert.equal((await live("direct-chat",invite)).access,true);
    await db.exec("reset role");
    await db.query("update sportmap.player_invites set status='blocked' where id=$1",[invite]);
    await actor();
    assert.equal((await live("direct-chat",invite)).access,false);
    assert.equal((await live("game-chat","v6-live-game")).latest,null);
    assert.deepEqual((await live("home",null,["v6-live-game","missing"])).slots,{"v6-live-game":null,missing:null});
    await db.exec("reset role");
    await db.query("update sportmap.participations set status='withdrawn' where game_id='v6-live-game' and player_id=$1",[member]);
    await actor();
    assert.equal((await live("game-chat","v6-live-game")).access,false);
    await actor(outsider);
    assert.deepEqual(await live("game-chat","v6-live-game"),{status:"session"});
    await db.exec("reset role");
    await db.query("delete from auth.sessions where id=$1",[session]);
    await actor();
    assert.deepEqual(await live("inbox"),{status:"session"});
  } finally { await db.close(); }
});
