import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";

const db = newDatabase();
before(() => initializeDatabase(db));
after(() => db.close());

async function actor(id, age = 0, otpAge = age) {
  await db.exec("reset role; set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
  await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:id,iat:Math.floor(Date.now()/1000)-age,amr:otpAge === null ? [] : [{method:"otp",timestamp:Math.floor(Date.now()/1000)-otpAge}]})]);
}
async function admin() { await db.exec("reset role"); }
async function rpc(name,args = []) {
  const placeholders = args.map((_,index) => "$" + (index+1)).join(",");
  return (await db.query("select public." + name + "(" + placeholders + ") as value",args)).rows[0].value;
}
async function users(count) {
  await admin();
  const ids = Array.from({length:count},() => randomUUID());
  for (const id of ids) await db.query("insert into auth.users(id) values ($1)",[id]);
  return ids;
}
async function game(owner,sport = "badminton",venue = "sample-thao-dien") {
  await admin();
  const id = "core-" + randomUUID();
  await db.query(
    "insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id) values ($1,$2,$3,'Buổi thử','Test game',now()+interval '2 hours',4,'all',0,'open',$4)",
    [id,sport,venue,owner],
  );
  return id;
}
async function confirm(owner,player,id) {
  await actor(player);
  assert.equal(await rpc("sportmap_request_slot",[id,0]),"pending");
  await actor(owner);
  assert.equal(await rpc("sportmap_decide_slot",[id,player,true,0]),"confirmed");
}

test("profile details update atomically, validate per-sport levels and preserve private addresses", async () => {
  const [player,other] = await users(2);
  await actor(player);
  const args = ["ho-chi-minh-city",true,"weekend","social",["badminton"],"Private address","Minh","Thích giao lưu.\r\nChơi cuối tuần.",JSON.stringify({badminton:"beginner"})];
  assert.equal(await rpc("sportmap_update_player_profile",args),"saved");
  let details = await rpc("sportmap_my_player_details");
  assert.equal(details.bio,"Thích giao lưu.\nChơi cuối tuần.");
  assert.equal(details.levels.badminton,"beginner");
  assert.equal(await rpc("sportmap_update_player_profile",[...args.slice(0,8),JSON.stringify({football:"beginner"})]),"invalid");
  assert.equal(await rpc("sportmap_update_player_profile",[...args.slice(0,6),"0901234567",...args.slice(7)]),"invalid");
  assert.deepEqual(await rpc("sportmap_my_player_details"),details);
  assert.equal(await rpc("sportmap_save_player_profile",args.slice(0,6)),"saved");
  assert.deepEqual(await rpc("sportmap_my_player_details"),details,"existing API preserves new profile details");
  await actor(other);
  assert.equal(await rpc("sportmap_my_player_details"),null);
  await assert.rejects(db.query("select * from sportmap.player_profiles"),/permission denied/);
});

test("play intents keep interest separate from seats and notify once after the organizer converts", async () => {
  const [owner,player,outsider] = await users(3);
  const id = randomUUID();
  const planned = await game(owner);
  const wrongSport = await game(owner,"football","sample-binh-thanh");
  await actor(owner);
  const input = [id,"badminton","ho-chi-minh-city","Muốn giao lưu.\r\nCuối tuần.","weekend"];
  assert.equal(await rpc("sportmap_create_play_intent",input),"saved");
  assert.equal(await rpc("sportmap_create_play_intent",input),"saved");
  await actor(player);
  assert.equal(await rpc("sportmap_set_intent_interest",[id,true]),"saved");
  assert.equal(await rpc("sportmap_set_intent_interest",[id,true]),"saved");
  const listed = await rpc("sportmap_list_play_intents",["VN"]);
  const intent = listed.find(row=>row.id===id);
  assert.equal(intent.interest_count,1);
  assert.ok(!JSON.stringify(intent).includes(owner));
  await actor(outsider);
  assert.equal(await rpc("sportmap_convert_play_intent",[id,planned]),"forbidden");
  await actor(owner);
  assert.equal(await rpc("sportmap_convert_play_intent",[id,wrongSport]),"unavailable");
  assert.equal(await rpc("sportmap_convert_play_intent",[id,planned]),"saved");
  assert.equal(await rpc("sportmap_convert_play_intent",[id,planned]),"saved");
  await actor(player);
  const notices = (await db.query("select * from public.sportmap_my_notifications()")).rows;
  assert.equal(notices.filter(row=>row.kind==="intent_converted").length,1);
  await admin();
  assert.equal((await db.query("select count(*)::int as count from sportmap.participations where game_id=$1",[planned])).rows[0].count,0);
  await db.query("update sportmap.games set status='closed' where id=$1",[planned]);
  await actor(player);
  assert.equal((await rpc("sportmap_list_play_intents",["VN"])).find(row=>row.id===id).game_id,planned);
  await admin();
  await db.exec("set role anon");
  await assert.rejects(db.query("select public.sportmap_list_play_intents('VN')"),/permission denied/);
});

test("attendance requires confirmed membership and trust excludes disputes and duplicate days", async () => {
  const [owner,player,outsider] = await users(3);
  const ids = [];
  for (let day=1;day<=3;day++) {
    const id = await game(owner);
    ids.push(id);
    await confirm(owner,player,id);
    await actor(owner);
    assert.equal(await rpc("sportmap_complete_game",[id]),"unavailable");
    await admin();
    await db.query("update sportmap.games set starts_at=now()-$2::integer*interval '1 day' where id=$1",[id,day]);
    await actor(outsider);
    assert.equal(await rpc("sportmap_complete_game",[id]),"forbidden");
    assert.equal(await rpc("sportmap_attendance_sheet",[id]),null);
    await actor(owner);
    assert.equal(await rpc("sportmap_complete_game",[id]),"saved");
    assert.equal(await rpc("sportmap_complete_game",[id]),"saved");
    assert.equal(await rpc("sportmap_record_attendance",[id,player,true,""]),"saved");
    await actor(player);
    assert.equal(await rpc("sportmap_record_attendance",[id,outsider,true,""]),"forbidden");
    assert.equal(await rpc("sportmap_record_attendance",[id,player,false,"Tôi muốn giải trình.\r\nCần đối chiếu."]),"saved");
    const disputed = await rpc("sportmap_my_trust");
    assert.equal(disputed.attended,day-1);
    assert.equal(await rpc("sportmap_record_attendance",[id,player,true,"Đã xác nhận"]),"saved");
  }
  let trust = await rpc("sportmap_my_trust");
  assert.deepEqual(trust,{score:100,attended:3,absent:0});
  await actor(owner);
  assert.equal(await rpc("sportmap_record_attendance",[ids[0],player,false,""]),"saved");
  await actor(player);
  trust = await rpc("sportmap_my_trust");
  assert.equal(trust.score,null,"a disputed session cannot penalize the player");
  assert.equal(await rpc("sportmap_record_attendance",[ids[0],player,false,"Đồng ý"]),"saved");
  trust = await rpc("sportmap_my_trust");
  assert.deepEqual(trust,{score:67,attended:2,absent:1});
  await actor(owner);
  assert.equal(await rpc("sportmap_delete_my_account",["DELETE"]),"deleted");
  await actor(player);
  assert.deepEqual(await rpc("sportmap_my_trust"),{score:67,attended:2,absent:1});
});

test("background reminders and chat notices honor preferences and reject unprivileged job execution", async () => {
  const [owner,player] = await users(2);
  const id = await game(owner);
  await confirm(owner,player,id);
  await actor(player);
  assert.equal(await rpc("sportmap_save_notification_preferences",[false,false]),"saved");
  await admin();
  await db.query("update sportmap.games set starts_at=now()+interval '30 minutes' where id=$1",[id]);
  await db.exec("set role sportmap_jobs");
  assert.equal(await rpc("sportmap_process_due_jobs"),1);
  assert.equal(await rpc("sportmap_process_due_jobs"),0);
  await assert.rejects(db.query("select * from sportmap.player_profiles"),/permission denied/);
  await actor(owner);
  await assert.rejects(db.query("select public.sportmap_process_due_jobs()"),/permission denied/);
  assert.equal((await db.query("select * from public.sportmap_my_notifications()")).rows.filter(row=>row.kind==="reminder").length,1);
  assert.equal(await rpc("sportmap_send_game_message",[id,"Tin mới",randomUUID()]),"saved");
  await actor(player);
  assert.equal((await db.query("select * from public.sportmap_my_notifications()")).rows.length,0);
  await rpc("sportmap_save_notification_preferences",[true,true]);
  await actor(owner);
  const request = randomUUID();
  await rpc("sportmap_send_game_message",[id,"Tin tiếp theo",request]);
  await rpc("sportmap_send_game_message",[id,"Tin tiếp theo",request]);
  await actor(player);
  const notices = (await db.query("select * from public.sportmap_my_notifications()")).rows;
  assert.equal(notices.filter(row=>row.kind==="game_message").length,1);
  await actor(owner);
  await rpc("sportmap_read_notification",[notices[0].id]);
  await actor(player);
  assert.equal((await db.query("select * from public.sportmap_my_notifications()")).rows[0].is_read,false);
});

test("moderation is scoped and account deletion requires fresh authentication and cleans ownership", async () => {
  const [owner,reporter,moderator] = await users(3);
  const id = await game(owner);
  await confirm(owner,reporter,id);
  await actor(owner);
  assert.equal(await rpc("sportmap_update_player_profile",["ho-chi-minh-city",true,"weekend","social",["badminton"],"Private address","Host","Chơi giao lưu",JSON.stringify({})]),"saved");
  await rpc("sportmap_send_game_message",[id,"Nội dung cần kiểm tra",randomUUID()]);
  const thread = await rpc("sportmap_game_thread",[id]);
  await actor(reporter);
  assert.equal(await rpc("sportmap_report_content",["game_message",thread.messages[0].id,"spam"]),"saved");
  assert.deepEqual((await db.query("select * from public.sportmap_moderation_queue()")).rows,[]);
  await admin();
  await db.query("insert into sportmap.moderators values ($1,'VN')",[moderator]);
  await actor(moderator);
  assert.equal(await rpc("sportmap_is_moderator"),true);
  const reports = (await db.query("select * from public.sportmap_moderation_queue()")).rows;
  assert.equal(reports.length,1);
  assert.ok(!JSON.stringify(reports).includes(reporter));
  await actor(reporter);
  assert.equal(await rpc("sportmap_resolve_report",[reports[0].id,"reviewed"]),"forbidden");
  await actor(moderator);
  assert.equal(await rpc("sportmap_resolve_report",[reports[0].id,"reviewed"]),"saved");
  await actor(owner,600);
  assert.equal(await rpc("sportmap_delete_my_account",["DELETE"]),"reauth");
  await actor(owner,0,600);
  assert.equal(await rpc("sportmap_delete_my_account",["DELETE"]),"reauth","freshly refreshed JWT cannot substitute for OTP");
  await actor(owner,0,null);
  assert.equal(await rpc("sportmap_delete_my_account",["DELETE"]),"reauth","missing OTP AMR fails closed");
  await actor(owner);
  assert.equal(await rpc("sportmap_delete_my_account",["wrong"]),"invalid");
  assert.equal(await rpc("sportmap_delete_my_account",["DELETE"]),"deleted");
  await admin();
  assert.equal((await db.query("select count(*)::int as count from auth.users where id=$1",[owner])).rows[0].count,0);
  assert.equal((await db.query("select count(*)::int as count from sportmap.player_profiles where user_id=$1",[owner])).rows[0].count,0);
  const [remaining] = (await db.query("select host_user_id,status,description from sportmap.games where id=$1",[id])).rows;
  assert.deepEqual(remaining,{host_user_id:null,status:"cancelled",description:""});
  assert.equal((await db.query("select evidence from sportmap.safety_reports where id=$1",[reports[0].id])).rows[0].evidence,"");
  await actor(reporter);
  assert.equal(await rpc("sportmap_is_moderator"),false);
});


test("intent conversion choices exclude wrong sport, host, past, private and cancelled games at DB",async()=>{
  const [owner,outsider]=await users(2);
  const planned=await game(owner);
  await game(owner,"football","sample-binh-thanh");
  await game(outsider);
  await admin();
  await db.exec("insert into sportmap.venues(id,city_id,name,area,point,is_public) select 'review-private','ho-chi-minh-city','Private facility','Private',point,false from sportmap.venues where id='sample-thao-dien'; insert into sportmap.venue_sports values('review-private','badminton')");
  await game(owner,"badminton","review-private");
  const past=await game(owner), cancelled=await game(owner);
  await admin();
  await db.query("update sportmap.games set starts_at=now()-interval '1 hour' where id=$1",[past]);
  await db.query("update sportmap.games set status='cancelled' where id=$1",[cancelled]);
  const intent=randomUUID();await actor(owner);
  assert.equal(await rpc("sportmap_create_play_intent",[intent,"badminton","ho-chi-minh-city","Thử lựa chọn đúng môn","weekend"]),"saved");
  const rows=(await db.query("select * from public.sportmap_intent_games($1)",[intent])).rows;
  assert.deepEqual(rows.map(row=>row.game_id),[planned]);
  await actor(outsider);
  assert.deepEqual((await db.query("select * from public.sportmap_intent_games($1)",[intent])).rows,[]);
  await admin();await db.exec("set role anon");
  await assert.rejects(db.query("select * from public.sportmap_intent_games($1)",[intent]),/permission denied/);
});

test("retired price arguments and private national import queue are inaccessible through the public API",async()=>{
  await admin();
  const result=await db.query("select proname,proargnames from pg_proc join pg_namespace n on n.oid=pronamespace where n.nspname='public' and proname in ('sportmap_create_game','sportmap_reschedule_game')");
  assert.equal(result.rows.length,2);
  for(const row of result.rows)assert.ok(!row.proargnames.includes("fee"));
  const [id]=await users(1);await actor(id);
  await assert.rejects(db.query("select * from sportmap.venue_import_candidates"),/permission denied/);
  await assert.rejects(db.query("insert into sportmap.venue_import_candidates default values"),/permission denied/);
  await admin();await db.exec("set role sportmap_discovery_reader");
  await assert.rejects(db.query("select * from sportmap.venue_import_candidates"),/permission denied/);
});

test("chat history pages are bounded, gap-free and enforce current membership and blocks", async () => {
  const [host, member, outsider] = await users(3);
  const id = await game(host);
  await confirm(host, member, id);
  await admin();
  await db.query(`insert into sportmap.game_messages(game_id,sender_id,request_id,body)
    select $1,$2,gen_random_uuid(),'Message '||n from generate_series(1,53) n`, [id,host]);
  await actor(member);
  const latest = (await rpc("sportmap_game_thread_page", [id,null])).page;
  assert.equal(latest.messages.length,50);
  assert.equal(latest.older,latest.messages[0].id);
  await admin();
  await db.query("insert into sportmap.game_messages(game_id,sender_id,request_id,body) values($1,$2,gen_random_uuid(),'new arrival')",[id,host]);
  await actor(member);
  const older = (await rpc("sportmap_game_thread_page", [id,latest.older])).page;
  assert.deepEqual(older.messages.map(message=>message.text),["Message 1","Message 2","Message 3"]);
  assert.equal(older.older,null);
  await actor(outsider);
  assert.equal(await rpc("sportmap_game_thread_page",[id,latest.older]),null);
  await admin();
  await db.query("insert into sportmap.player_profiles(user_id,city_id,visible) values($1,'ho-chi-minh-city',true),($2,'ho-chi-minh-city',true)",[host,member]);
  const invite = randomUUID();
  await db.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status) values($1,$2,$3,'badminton','accepted')",[invite,host,member]);
  await db.query(`insert into sportmap.player_messages(invite_id,sender_id,body)
    select $1,$2,'Direct '||n from generate_series(1,51) n`,[invite,host]);
  await actor(member);
  const inbox = async () => (await db.query("select * from public.sportmap_my_conversations()")).rows;
  const conversations = await inbox();
  assert.deepEqual(new Set(conversations.map(row => row.kind)), new Set(["direct", "game"]));
  assert.equal(conversations.find(row => row.thread_id === invite).preview, "Direct 51");
  assert.equal(conversations.find(row => row.thread_id === invite).has_unread_notice, true);
  assert.equal(conversations.find(row => row.thread_id === id).preview, "new arrival");
  await actor(outsider);
  assert.deepEqual(await inbox(), []);
  await actor(member);
  const direct = (await rpc("sportmap_player_thread_page",[invite,null])).page;
  assert.equal(direct.messages.length,50);
  assert.deepEqual((await rpc("sportmap_player_thread_page",[invite,direct.older])).page.messages.map(m=>m.text),["Direct 1"]);
  assert.equal(await rpc("sportmap_answer_player_invite",[invite,"blocked"]),"saved");
  assert.equal(await rpc("sportmap_player_thread_page",[invite,direct.older]),null);
  assert.deepEqual((await rpc("sportmap_game_thread_page",[id,latest.older])).page.messages,[]);
  assert.deepEqual((await inbox()).map(row => [row.kind, row.preview, row.has_unread_notice]), [["game", null, false]]);
  await admin();
  await db.query("update sportmap.participations set status='withdrawn' where game_id=$1 and player_id=$2",[id,member]);
  await actor(member);
  assert.equal(await rpc("sportmap_game_thread_page",[id,latest.older]),null);
  assert.deepEqual(await inbox(), []);
  await admin(); await db.exec("set role anon");
  await assert.rejects(inbox(), /permission denied/);
});

test("intent pages filter before pagination and owners can edit and extend once without granting seats", async () => {
  const [owner, interested, outsider] = await users(3);
  await db.query(`insert into sportmap.play_intents(id,host_id,sport_id,city_id,description,preferred_time,created_at,expires_at)
    select gen_random_uuid(),$1,'tennis','ha-noi','Intent '||n,'flexible', now()+n*interval '1 second',now()+interval '1 day'
    from generate_series(1,23) n`,[owner]);
  await actor(outsider);
  const params = ["VN","ha-noi","tennis",false];
  const first = await rpc("sportmap_play_intents_page",[...params,null]);
  assert.equal(first.intents.length,20);
  const second = await rpc("sportmap_play_intents_page",[...params,first.older]);
  assert.equal(second.intents.length,3);
  assert.equal(new Set([...first.intents,...second.intents].map(intent=>intent.id)).size,23);
  assert.equal(second.older,null);
  assert.deepEqual((await rpc("sportmap_play_intents_page",["VN","ha-noi","tennis",true,null])).intents,[]);
  const {id, expires_at: expiry} = first.intents[0];
  assert.equal(await rpc("sportmap_edit_play_intent",[id,"Unauthorized","weekend"]),"unavailable");
  assert.equal(await rpc("sportmap_extend_play_intent",[id]),"unavailable");
  await actor(interested);
  assert.equal(await rpc("sportmap_set_intent_interest",[id,true]),"saved");
  await actor(owner);
  assert.equal(await rpc("sportmap_edit_play_intent",[id,"Gọi 0901234567","weekend"]),"invalid");
  assert.equal(await rpc("sportmap_edit_play_intent",[id,"Chơi tối cuối tuần","weekend"]),"saved");
  assert.equal(await rpc("sportmap_extend_play_intent",[id]),"saved");
  assert.equal(await rpc("sportmap_extend_play_intent",[id]),"unavailable");
  const edited = (await rpc("sportmap_play_intents_page",["VN","ha-noi","tennis",true,null])).intents.find(intent=>intent.id===id);
  assert.equal(edited.description,"Chơi tối cuối tuần");
  assert.equal(edited.preferred_time,"weekend");
  assert.equal(edited.interest_count,1);
  assert.equal(edited.game_id,null);
  assert.equal(Date.parse(edited.expires_at)-Date.parse(expiry),7*86400000);
  assert.equal(await rpc("sportmap_cancel_play_intent",[id]),"saved");
  assert.equal((await rpc("sportmap_play_intents_page",["VN","ha-noi","tennis",true,null])).intents.find(intent=>intent.id===id).status,"cancelled");
  assert.ok(!(await rpc("sportmap_play_intents_page",[...params,null])).intents.some(intent=>intent.id===id));
});

test("notification pages reach old unread records without skips, duplicates or cross-user data", async () => {
  const [recipient, outsider] = await users(2);
  const id = await game(recipient);
  await admin();
  await db.query(`insert into sportmap.game_events(game_id,kind,schedule_revision)
    select $1,'GameCancelled',0 from generate_series(1,101)`, [id]);
  await db.query(`insert into sportmap.game_inbox(recipient_id,event_id)
    select $1,id from sportmap.game_events where game_id=$2 on conflict do nothing`, [recipient,id]);
  await db.query(`insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
    select $1,'reminder','/my-games','paging:'||($1::uuid)::text||':'||n from generate_series(1,101) n`, [recipient]);
  await db.query(`insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
    values($1,'reminder','/account','outsider:'||($1::uuid)::text)`, [outsider]);
  await actor(recipient);
  assert.equal((await db.query("select * from public.sportmap_my_game_inbox()")).rows.length,50);
  assert.equal((await db.query("select * from public.sportmap_my_notifications()")).rows.length,100);
  for (const [name,key,mark] of [
    ["sportmap_game_inbox_page","event_id","sportmap_read_game_inbox"],
    ["sportmap_notifications_page","id","sportmap_read_notification"],
  ]) {
    const first = await rpc(name);
    assert.equal(first.items.length,50);
    assert.equal(first.older,first.items.at(-1)[key]);
    const second = await rpc(name,[first.older]);
    const last = await rpc(name,[second.older]);
    assert.equal(second.items.length,50);
    assert.equal(last.items.length,1);
    assert.equal(last.older,null);
    const all = [...first.items,...second.items,...last.items];
    assert.equal(new Set(all.map(row=>row[key])).size,101);
    assert.ok(all.every(row=>!row.is_read));
    assert.ok(all.every((row,index)=>index===0 || BigInt(all[index-1][key]) > BigInt(row[key])));
    assert.deepEqual(await rpc(name,[last.items[0][key]]),{items:[],older:null});
    await rpc(mark,[last.items[0][key]]);
    assert.equal((await rpc(name,[second.older])).items[0].is_read,true);
    await actor(outsider);
    await rpc(mark,[first.items[0][key]]);
    const other = await rpc(name,[first.older]);
    assert.ok(other.items.every(row=>!all.some(owned=>owned[key]===row[key])));
    await actor(recipient);
    assert.equal((await rpc(name)).items[0].is_read,false,"another user cannot mark our notice");
  }
});

test("notification cursors tolerate new inserts while retaining recipient privacy and bounded grants", async () => {
  const [recipient] = await users(1);
  await admin();
  await db.query(`insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
    select $1,'reminder','/my-games','insert-page:'||($1::uuid)::text||':'||n from generate_series(1,51) n`,[recipient]);
  await actor(recipient);
  const first = await rpc("sportmap_notifications_page");
  await admin();
  await db.query(`insert into sportmap.user_notifications(recipient_id,kind,target_path,dedup_key)
    values($1,'reminder','/my-games','new-page:'||($1::uuid)::text)`,[recipient]);
  await actor(recipient);
  const next = await rpc("sportmap_notifications_page",[first.older]);
  assert.equal(next.items.length,1);
  assert.ok(BigInt(next.items[0].id)<BigInt(first.older));
  for(const name of ["sportmap_notifications_page","sportmap_game_inbox_page"]) {
    for(const cursor of [0,-1]) assert.deepEqual(await rpc(name,[cursor]),{items:[],older:null});
    await assert.rejects(db.query("select * from sportmap.user_notifications"),/permission denied/);
    await db.exec("reset role; set role anon");
    await assert.rejects(rpc(name),/permission denied/);
    await actor(recipient);
    await db.query("select set_config('request.jwt.claim.sub','',false)");
    assert.deepEqual(await rpc(name),{items:[],older:null});
    await actor(recipient);
  }
});

test("regular recruitment stays distinct from game conversion and is filtered before pagination", async () => {
  const [owner, player] = await users(2);
  const existingGame = await game(owner);
  const id = randomUUID();
  const input = [id, "badminton", "ho-chi-minh-city", "Nhóm tuyển người chơi đều.", "weekend"];
  await actor(owner);
  assert.equal(await rpc("sportmap_create_play_intent_v2", [...input, "team"]), "invalid");
  assert.equal(await rpc("sportmap_create_play_intent_v2", [...input, null]), "invalid");
  assert.equal(await rpc("sportmap_create_play_intent_v2", [...input, "regular"]), "saved");
  assert.equal(await rpc("sportmap_create_play_intent_v2", [...input, "regular"]), "saved");
  assert.equal(await rpc("sportmap_create_play_intent", input), "unavailable");
  assert.equal(await rpc("sportmap_intent_draft", [id]), null);
  assert.equal((await db.query("select * from public.sportmap_intent_games($1)", [id])).rows.length, 0);
  assert.equal(await rpc("sportmap_convert_play_intent", [id, existingGame]), "unavailable");

  const request = randomUUID();
  const [{ start }] = (await db.query(`select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI') as start`)).rows;
  assert.equal(await rpc("sportmap_create_game_v2", [
    request, "badminton", "sample-thao-dien", start, 2, "all", "{}", "", "{}", id,
  ]), "invalid_intent");
  await admin();
  assert.equal((await db.query("select id from sportmap.games where id=$1", ["game-" + request])).rows.length, 0);
  await assert.rejects(db.query("update sportmap.play_intents set game_id=$1 where id=$2", [existingGame, id]), /regular_intents_do_not_convert/);

  const legacy = randomUUID();
  await actor(owner);
  assert.equal(await rpc("sportmap_create_play_intent", [legacy, ...input.slice(1)]), "saved");
  await admin();
  await db.query(`insert into sportmap.play_intents(id,host_id,sport_id,city_id,description,preferred_time,purpose,created_at)
    select gen_random_uuid(),$1,'badminton','ho-chi-minh-city','Tuyển thêm thành viên','weekend',purpose,
      now()+n*interval '1 second'+case when purpose='session' then interval '2 minutes' else interval '0' end
    from generate_series(1,21) n cross join (values ('session'),('regular')) p(purpose)`, [owner]);
  await actor(player);
  assert.equal(await rpc("sportmap_set_intent_interest", [id, true]), "saved");
  assert.equal(await rpc("sportmap_set_intent_interest", [id, true]), "saved");
  assert.equal(await rpc("sportmap_cancel_play_intent", [id]), "unavailable");
  const list = (before, purpose, mine = false) => rpc("sportmap_play_intents_page_v2", ["VN","ho-chi-minh-city","badminton",mine,before,purpose]);
  const first = await list(null, "regular");
  const older = await list(first.older, "regular");
  assert.equal(first.intents.length, 20);
  assert.equal(older.intents.length, 2);
  assert.equal(older.older, null);
  const rows = [...first.intents, ...older.intents];
  assert.equal(new Set(rows.map(row => row.id)).size, 22);
  assert.ok(rows.every(row => row.purpose === "regular" && row.game_id === null && !("host_id" in row)));
  const card = rows.find(row => row.id === id);
  assert.equal(card.interest_count, 1);
  assert.equal(card.interested, true);
  assert.deepEqual(await list(legacy, "regular"), {intents: [], older: null});
  const legacyPage = await rpc("sportmap_play_intents_page", ["VN","ho-chi-minh-city","badminton",false,null]);
  assert.ok(legacyPage.intents.every(row => row.id !== id && !("purpose" in row)));
  assert.ok(!(await rpc("sportmap_list_play_intents", ["VN"])).some(row => row.id === id));
  assert.ok((await list(null, "session")).intents.every(row => row.purpose === "session"));
  assert.deepEqual(await list(null, "regular", true), {intents: [], older: null});
  await actor(owner);
  assert.equal(await rpc("sportmap_cancel_play_intent", [id]), "saved");
  assert.equal((await list(first.older, "regular", true)).intents.find(row => row.id === id).status, "cancelled");
  await actor(player);
  assert.ok(!(await list(first.older, "regular")).intents.some(row => row.id === id));
  assert.equal(await rpc("sportmap_set_intent_interest", [id, true]), "unavailable");
  await admin();
  await db.exec("set role anon");
  await assert.rejects(list(null, "regular"), /permission denied/);
  await assert.rejects(rpc("sportmap_create_play_intent_v2", [...input, "regular"]), /permission denied/);
  await admin();
});

test("pair requests need consent, approve both seats atomically and release only the withdrawn seat", async () => {
  const [host, inviter, partner, outsider] = await users(4);
  const id = await game(host);
  const connection = randomUUID();
  await db.query("update sportmap.games set open_slots=1,game_choices=$2 where id=$1", [id,'{"format":"doubles"}']);
  await db.query("insert into sportmap.player_profiles(user_id,city_id) values($1,'ho-chi-minh-city'),($2,'ho-chi-minh-city')",[inviter,partner]);
  await db.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status) values($1,$2,$3,'badminton','accepted')",[connection,inviter,partner]);
  const change = (op,target=connection,revision=0) => rpc("sportmap_change_game_pair",[id,revision,op,target]);
  const inbox = async () => (await db.query("select * from public.sportmap_my_game_pairs()")).rows;
  const capacity = async () => {
    await admin();
    return (await db.query(`select open_slots,(select count(*)::int from sportmap.participations where game_id=$1 and status='confirmed') as confirmed
      from sportmap.games where id=$1`,[id])).rows[0];
  };
  await actor(outsider);
  assert.equal(await change("invite"),"forbidden");
  assert.equal((await db.query("select * from public.sportmap_pair_contacts($1)",[id])).rows.length,0);
  await actor(inviter);
  assert.equal((await db.query("select * from public.sportmap_pair_contacts($1)",[id])).rows[0].connection_id,connection);
  assert.equal(await change("invite"),"invited");
  assert.equal(await change("invite"),"invited");
  assert.equal((await inbox()).length,1);
  const pair = (await inbox())[0].id;
  assert.equal(await change("accept",pair),"forbidden");
  await actor(host);
  assert.deepEqual(await inbox(),[]);
  assert.equal(await change("approve",pair),"unavailable");
  await actor(partner);
  assert.equal((await inbox())[0].role,"partner");
  assert.equal(await change("accept",pair,1),"stale");
  assert.equal(await change("accept",pair),"pending");
  assert.equal(await change("accept",pair),"pending");
  await actor(outsider);
  assert.deepEqual(await inbox(),[]);
  assert.equal(await change("cancel",pair),"forbidden");
  await actor(host);
  assert.equal((await inbox())[0].role,"host");
  assert.equal(await change("approve",pair),"full");
  assert.deepEqual(await capacity(),{open_slots:1,confirmed:0});
  await db.query("update sportmap.games set open_slots=2 where id=$1",[id]);
  await actor(host);
  assert.equal(await change("approve",pair),"approved");
  assert.equal(await change("approve",pair),"approved");
  assert.deepEqual(await capacity(),{open_slots:0,confirmed:2});
  await actor(inviter);
  assert.equal(await rpc("sportmap_withdraw_slot",[id,0]),"withdrawn");
  assert.equal(await rpc("sportmap_withdraw_slot",[id,0]),"withdrawn");
  assert.deepEqual(await capacity(),{open_slots:1,confirmed:1});
  assert.equal((await db.query("select player_id from sportmap.participations where game_id=$1 and status='confirmed'",[id])).rows[0].player_id,partner);
  await db.exec("set role anon");
  await assert.rejects(inbox(),/permission denied/);
  await admin();
});

test("pair consent expires or is revoked on reschedule, cancellation and blocking", async () => {
  const [host, inviter, partner] = await users(3);
  const id = await game(host);
  const connection = randomUUID();
  await db.query("update sportmap.games set game_choices=$2 where id=$1",[id,'{"format":"doubles"}']);
  await db.query("insert into sportmap.player_profiles(user_id,city_id) values($1,'ho-chi-minh-city'),($2,'ho-chi-minh-city')",[inviter,partner]);
  await db.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status) values($1,$2,$3,'badminton','accepted')",[connection,inviter,partner]);
  const change = (op,target=connection,revision=0) => rpc("sportmap_change_game_pair",[id,revision,op,target]);
  const invite = async (revision=0) => {
    await actor(inviter);
    assert.equal(await change("invite",connection,revision),"invited");
    return (await db.query("select id from public.sportmap_my_game_pairs()")).rows[0].id;
  };
  const expired = await invite();
  await admin();
  await db.query("update sportmap.game_pair_requests set expires_at=now()-interval '1 second' where id=$1",[expired]);
  await actor(partner);
  assert.equal(await change("accept",expired),"unavailable");
  const cancelled = await invite();
  await actor(partner);
  assert.equal(await change("accept",cancelled),"pending");
  assert.equal(await change("cancel",cancelled),"cancelled");
  await actor(host);
  assert.equal(await change("approve",cancelled),"unavailable");
  const old = await invite();
  await admin();
  await db.query("update sportmap.games set schedule_revision=1 where id=$1",[id]);
  await actor(partner);
  assert.equal(await change("accept",old,1),"stale");
  const blocked = await invite(1);
  await actor(partner);
  assert.equal(await change("accept",blocked,1),"pending");
  await admin();
  await db.query("update sportmap.player_invites set status='blocked' where id=$1",[connection]);
  await actor(host);
  assert.equal(await change("approve",blocked,1),"unavailable");
  assert.deepEqual((await db.query("select * from public.sportmap_my_game_pairs()")).rows,[]);
  await admin();
  assert.equal((await db.query("select open_slots from sportmap.games where id=$1",[id])).rows[0].open_slots,4);
});

test("opponent intents are football-only and never allocate or convert to individual seats", async () => {
  const [host, responder] = await users(2);
  const id = randomUUID();
  const gameId = await game(host);
  const description = "Đội sân 7 trình độ trung bình tìm đối tối Chủ nhật.";
  const create = (sport, text = description) => rpc("sportmap_create_play_intent_v2", [
    id, sport, "ho-chi-minh-city", text, "weekend", "opponent",
  ]);
  const list = (purpose, before = null, mine = false) => rpc("sportmap_play_intents_page_v2", [
    "VN", "ho-chi-minh-city", "football", mine, before, purpose,
  ]);
  await actor(host);
  assert.equal(await create("badminton"), "invalid");
  assert.equal(await create("football", "Liên hệ 0901234567"), "invalid");
  assert.equal(await create("football"), "saved");
  assert.equal(await create("football"), "saved");
  assert.equal(await create("football", "Nội dung khác"), "unavailable");
  assert.equal(await rpc("sportmap_intent_draft", [id]), null);
  assert.equal((await db.query("select * from public.sportmap_intent_games($1)", [id])).rows.length, 0);
  assert.equal(await rpc("sportmap_convert_play_intent", [id, gameId]), "unavailable");
  const request = randomUUID();
  const [{ start }] = (await db.query(`select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI') as start`)).rows;
  assert.equal(await rpc("sportmap_create_game_v2", [
    request, "football", "sample-binh-thanh", start, 2, "all", "{}", "", "{}", id,
  ]), "invalid_intent");

  await actor(responder);
  assert.equal(await rpc("sportmap_convert_play_intent", [id, gameId]), "forbidden");
  assert.equal(await rpc("sportmap_cancel_play_intent", [id]), "unavailable");
  assert.equal(await rpc("sportmap_set_intent_interest", [id, true]), "saved");
  assert.equal(await rpc("sportmap_set_intent_interest", [id, true]), "saved");
  const card = (await list("opponent")).intents.find(row => row.id === id);
  assert.equal(card.interest_count, 1);
  assert.equal(card.interested, true);
  assert.equal(card.game_id, null);
  assert.ok(!("host_id" in card));
  assert.ok((await list("all")).intents.some(row => row.id === id));
  assert.ok(!(await list(null)).intents.some(row => row.id === id));
  assert.deepEqual(await list(null, id), { intents: [], older: null });
  assert.ok(!(await rpc("sportmap_list_play_intents", ["VN"])).some(row => row.id === id));
  assert.deepEqual(await list("opponent", null, true), { intents: [], older: null });
  assert.equal(await rpc("sportmap_set_intent_interest", [id, false]), "saved");
  assert.equal((await list("opponent")).intents.find(row => row.id === id).interest_count, 0);
  await actor(host);
  assert.equal(await rpc("sportmap_cancel_play_intent", [id]), "saved");
  assert.equal((await list("opponent", null, true)).intents.find(row => row.id === id).status, "cancelled");
  await actor(responder);
  assert.ok(!(await list("all")).intents.some(row => row.id === id));
  assert.equal(await rpc("sportmap_set_intent_interest", [id, true]), "unavailable");

  await admin();
  assert.equal((await db.query("select id from sportmap.games where id=$1", ["game-" + request])).rows.length, 0);
  assert.equal((await db.query("select player_id from sportmap.participations where game_id=$1", [gameId])).rows.length, 0);
  await assert.rejects(db.query("update sportmap.play_intents set game_id=$1 where id=$2", [gameId,id]), /regular_intents_do_not_convert/);
  await assert.rejects(db.query("update sportmap.play_intents set sport_id='badminton' where id=$1", [id]), /play_intents_purpose_check/);
  await db.exec("set role anon");
  await assert.rejects(list("opponent"), /permission denied/);
  await admin();
});

async function pairFixture(host, inviter, partner) {
  const id = await game(host);
  await db.query("update sportmap.games set open_slots=2,game_choices=$2 where id=$1", [id,'{"format":"doubles"}']);
  const connections = new Map();
  async function pair(a, b, revision = 0) {
    await admin();
    const key = a + ":" + b;
    let connection = connections.get(key);
    if (!connection) {
      connection = randomUUID();
      await db.query("insert into sportmap.player_profiles(user_id,city_id) values($1,'ho-chi-minh-city'),($2,'ho-chi-minh-city') on conflict do nothing",[a,b]);
      await db.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status) values($1,$2,$3,'badminton','accepted')",[connection,a,b]);
      connections.set(key, connection);
    }
    assert.equal(await change(a,"invite",connection,revision),"invited");
    const request = (await inbox(a)).find(row => row.game_id===id).id;
    assert.equal(await change(b,"accept",request,revision),"pending");
    return { request, connection };
  }
  async function change(user, operation, request, revision = 0) {
    await actor(user);
    return rpc("sportmap_change_game_pair",[id,revision,operation,request]);
  }
  async function inbox(user) {
    await actor(user);
    return (await db.query("select * from public.sportmap_my_game_pairs_v2()")).rows;
  }
  async function capacity() {
    await admin();
    return (await db.query(`select open_slots,
      (select count(*)::int from sportmap.participations where game_id=$1 and status='confirmed') as confirmed,
      (select count(*)::int from sportmap.game_pair_requests where game_id=$1 and status='offered') as pair_offers
      from sportmap.games where id=$1`,[id])).rows[0];
  }
  const first = await pair(inviter,partner);
  return { id, first, pair, change, inbox, capacity };
}

test("the waitlist prioritizes solo offers, holds two seats for the first eligible pair and requires both to confirm", async () => {
  const [host, inviter, partner, nextInviter, nextPartner, solo, holder, outsider] = await users(8);
  const { id, first, pair, change, inbox, capacity } = await pairFixture(host,inviter,partner);
  const next = await pair(nextInviter,nextPartner);
  await confirm(host,holder,id);
  assert.equal(await change(outsider,"queue",first.request),"forbidden");
  assert.equal(await change(host,"queue",first.request),"queued");
  assert.equal(await change(host,"queue",next.request),"queued");
  assert.equal(await change(inviter,"confirm",first.request),"unavailable");
  assert.deepEqual(await capacity(),{open_slots:1,confirmed:1,pair_offers:0});
  await db.query("insert into sportmap.participations(game_id,player_id,status) values($1,$2,'waitlisted')",[id,solo]);
  await actor(holder);
  assert.equal(await rpc("sportmap_withdraw_slot",[id,0]),"withdrawn");
  assert.deepEqual(await capacity(),{open_slots:1,confirmed:0,pair_offers:0});
  await actor(solo);
  assert.equal(await rpc("sportmap_withdraw_slot",[id,0]),"withdrawn");
  assert.deepEqual(await capacity(),{open_slots:0,confirmed:0,pair_offers:1});
  assert.equal((await inbox(inviter))[0].status,"offered");
  assert.equal((await inbox(nextInviter))[0].status,"queued");
  assert.deepEqual(await inbox(outsider),[]);
  assert.equal(await change(host,"confirm",first.request),"forbidden");
  assert.equal(await change(inviter,"confirm",first.request,1),"stale");
  assert.equal(await change(inviter,"confirm",first.request),"pair_confirmed_waiting");
  assert.equal(await change(inviter,"confirm",first.request),"pair_confirmed_waiting");
  assert.equal((await inbox(inviter))[0].confirmed_offer,true);
  assert.equal((await inbox(partner))[0].confirmed_offer,false);
  assert.equal(await rpc("sportmap_can_use_game_chat",[id]),false);
  assert.deepEqual(await capacity(),{open_slots:0,confirmed:0,pair_offers:1});
  await db.exec("select sportmap.sweep_waitlists(); select sportmap.sweep_waitlists()");
  const { notices } = (await db.query("select count(*)::int as notices from sportmap.game_events where game_id=$1 and player_id in ($2,$3) and kind='WaitlistOffered'",[id,inviter,partner])).rows[0];
  assert.equal(notices,2);
  assert.equal(await change(partner,"confirm",first.request),"approved");
  assert.equal(await change(partner,"confirm",first.request),"approved");
  assert.deepEqual(await capacity(),{open_slots:0,confirmed:2,pair_offers:0});
  await actor(inviter);
  assert.equal(await rpc("sportmap_can_use_game_chat",[id]),true);
  assert.equal(await rpc("sportmap_withdraw_slot",[id,0]),"withdrawn");
  assert.deepEqual(await capacity(),{open_slots:1,confirmed:1,pair_offers:0});
  await actor(partner);
  assert.equal(await rpc("sportmap_withdraw_slot",[id,0]),"withdrawn");
  assert.equal((await inbox(nextPartner))[0].status,"offered");
});

test("pair hold expiry, cancellation, reschedule, blocking and account deletion refund exactly two seats", async () => {
  const [host, inviter, partner, nextInviter, nextPartner] = await users(5);
  const { id, first, pair, change, inbox, capacity } = await pairFixture(host,inviter,partner);
  const next = await pair(nextInviter,nextPartner);
  assert.equal(await change(host,"queue",first.request),"offered");
  assert.equal(await change(host,"queue",next.request),"queued");
  await admin();
  await db.query("update sportmap.game_pair_requests set expires_at=now()-interval '1 second' where id=$1",[first.request]);
  assert.equal(await change(inviter,"confirm",first.request),"unavailable");
  assert.equal((await inbox(nextPartner))[0].status,"offered");
  assert.deepEqual(await capacity(),{open_slots:0,confirmed:0,pair_offers:1});
  assert.equal(await change(nextInviter,"confirm",next.request),"pair_confirmed_waiting");
  assert.equal(await change(nextPartner,"cancel",next.request),"cancelled");
  assert.equal(await change(nextPartner,"cancel",next.request),"cancelled");
  assert.deepEqual(await capacity(),{open_slots:2,confirmed:0,pair_offers:0});

  const stale = await pair(inviter,partner);
  assert.equal(await change(host,"queue",stale.request),"offered");
  await admin();
  await db.query("update sportmap.games set schedule_revision=1 where id=$1",[id]);
  assert.equal(await change(partner,"confirm",stale.request,1),"stale");
  assert.deepEqual(await capacity(),{open_slots:2,confirmed:0,pair_offers:0});

  const blocked = await pair(inviter,partner,1);
  assert.equal(await change(host,"queue",blocked.request,1),"offered");
  await admin();
  await db.query("update sportmap.player_invites set status='blocked' where id=$1",[blocked.connection]);
  assert.deepEqual(await inbox(partner),[]);
  await admin();
  await db.exec("select sportmap.sweep_waitlists(); select sportmap.sweep_waitlists()");
  assert.deepEqual(await capacity(),{open_slots:2,confirmed:0,pair_offers:0});

  const deleted = await pair(nextInviter,nextPartner,1);
  assert.equal(await change(host,"queue",deleted.request,1),"offered");
  await actor(nextPartner);
  assert.equal(await rpc("sportmap_delete_my_account",["DELETE"]),"deleted");
  assert.deepEqual(await capacity(),{open_slots:2,confirmed:0,pair_offers:0});
  await db.exec("set role anon");
  await assert.rejects(db.query("select * from public.sportmap_my_game_pairs_v2()"), /permission denied/);
  await admin();
});


test("waitlist positions use existing position queues, reveal only the caller and never allocate seats", async () => {
  const [host,first,second,outfield,outsider] = await users(5);
  const id = await game(host,"football");
  await db.query("update sportmap.games set open_slots=0,goalkeeper_slots=1,outfield_slots=2 where id=$1",[id]);
  const goalkeepers=[first,second].sort();
  for(const [player,position] of [[goalkeepers[0],"goalkeeper"],[goalkeepers[1],"goalkeeper"],[outfield,"outfield"]])
    await db.query("insert into sportmap.participations(game_id,player_id,status,recruitment_position,requested_at) values($1,$2,'waitlisted',$3,now()-interval '5 minutes')",[id,player,position]);
  const ranks=async(user)=>{await actor(user);return (await db.query("select * from public.sportmap_my_waitlist_positions()")).rows;};
  const own=await ranks(goalkeepers[1]);
  assert.equal(own.length,1);assert.equal(Number(own[0].position),2);assert.equal(own[0].recruitment_position,"goalkeeper");
  assert.equal(Number((await ranks(outfield))[0].position),1);
  assert.deepEqual(await ranks(outsider),[]);assert.deepEqual(await ranks(host),[]);
  await admin();
  assert.equal((await db.query("select open_slots from sportmap.games where id=$1",[id])).rows[0].open_slots,0);
  assert.equal((await db.query("select count(*)::int as n from sportmap.participations where game_id=$1 and status='waitlisted'",[id])).rows[0].n,3);
  await db.exec("set role anon");await assert.rejects(db.query("select * from public.sportmap_my_waitlist_positions()"),/permission denied/);
});

test("pair queue positions exclude expired or ineligible pairs and stay separate from individuals", async () => {
  const [host,a,b,c,d,solo,holder,outsider] = await users(8);
  const {id,first,pair,change}=await pairFixture(host,a,b);const next=await pair(c,d);
  await confirm(host,holder,id);
  assert.equal(await change(host,"queue",first.request),"queued");
  assert.equal(await change(host,"queue",next.request),"queued");
  // Explicit timestamps avoid relying on wall-clock resolution and UUID ties.
  await admin();await db.query("update sportmap.game_pair_requests set queued_at=now()-case when id=$1 then interval '2 seconds' else interval '1 second' end where id in ($1,$2)",[first.request,next.request]);
  await admin();await db.query("insert into sportmap.participations(game_id,player_id,status) values($1,$2,'waitlisted')",[id,solo]);
  const ranks=async(user)=>{await actor(user);return (await db.query("select * from public.sportmap_my_waitlist_positions()")).rows;};
  assert.equal(Number((await ranks(c))[0].position),2);assert.equal((await ranks(c))[0].pair_id,next.request);
  assert.equal(Number((await ranks(a))[0].position),1);assert.equal(Number((await ranks(solo))[0].position),1);
  assert.deepEqual(await ranks(outsider),[]);
  await admin();await db.query("update sportmap.game_pair_requests set expires_at=now()-interval '1 second' where id=$1",[first.request]);
  assert.equal(Number((await ranks(c))[0].position),1);assert.deepEqual(await ranks(a),[]);
  await admin();await db.query("update sportmap.player_invites set status='blocked' where id=$1",[next.connection]);
  assert.deepEqual(await ranks(c),[]);
});
