import assert from "node:assert/strict";
import { Faker, en } from "@faker-js/faker";
import {randomUUID,randomBytes} from "node:crypto";
import {sdk,rpc,saveManifest} from "./lib.mjs";
export async function extraCore(state,{actor,check,create,confirm,db}) {
 const {manifest,config}=state;
 await check("Football position capacity is atomic through contention, withdrawal, offer, reschedule and expiry", async () => {
  const [host, first, second, waiting, field, outsider] =
    await Promise.all([actor(74), actor(75), actor(76), actor(77), actor(78), actor(79)]);
  const request = randomUUID();
  const game = "game-" + request;
  manifest.games.push({ id: game, host: host.actor.uuid, initialSlots: 3, kind: "product-position" });
  await saveManifest(state);
  const params = {
    request_id: request, target_venue_id: "sample-binh-thanh",
    local_start: new Date(Date.now() + 15 * 3600000).toISOString().slice(0, 16),
    game_level: "all", game_choices: { format: "7v7" }, game_description: "Kèo QA tuyển theo vị trí",
    game_brief: {}, source_intent: null, goalkeepers: 1, outfield_players: 2,
  };
  const createPositionGame = args => rpc(host, "sportmap_create_football_recruitment", args);
  assert.equal(await createPositionGame({ ...params, goalkeepers: -1 }), "invalid");
  assert.equal(await createPositionGame(params), "created");
  assert.equal(await createPositionGame(params), "created");
  assert.equal(await createPositionGame({ ...params, goalkeepers: 2 }), "invalid");

  const target = { target_game_id: game, expected_revision: 0 };
  const requestPosition = (player, position, revision = 0) => rpc(player, "sportmap_request_slot_v2", {
    ...target, expected_revision: revision, target_position: position,
  });
  const approve = (player, organizer = host) => rpc(organizer, "sportmap_decide_slot", {
    ...target, target_player_id: player.actor.uuid, approve: true,
  });
  const getCapacity = async () => {
    const [row] = await db.query("select sportmap.public_position_capacity($1) as value, open_slots from sportmap.games where id=$1", [game]);
    assert.equal(row.value.goalkeeper.open + row.value.outfield.open, row.open_slots);
    return [row.value.goalkeeper.open, row.value.outfield.open];
  };
  assert.equal(await rpc(first, "sportmap_request_slot", target), "unavailable");
  assert.equal(await requestPosition(first, "any"), "position_required");
  assert.equal(await requestPosition(first, "goalkeeper"), "pending");
  assert.equal(await requestPosition(first, "outfield"), "position_already_selected");
  assert.equal(await requestPosition(second, "goalkeeper"), "pending");
  assert.equal(await approve(first, outsider), "forbidden");

  const decisions = await Promise.all([approve(first), approve(second)]);
  assert.deepEqual(decisions.slice().sort(), ["confirmed", "full"]);
  const winner = decisions[0] === "confirmed" ? first : second;
  assert.deepEqual(await getCapacity(), [0, 2]);
  assert.equal(await requestPosition(waiting, "goalkeeper"), "waitlisted");
  assert.equal(await requestPosition(field, "outfield"), "pending");
  const queue = await rpc(host, "sportmap_host_queue_v2");
  assert.equal(queue.find(row => row.game_id === game && row.player_id === field.actor.uuid).recruitment_position, "outfield");
  assert.ok(!(await rpc(outsider, "sportmap_host_queue_v2")).some(row => row.game_id === game));
  assert.equal(await approve(field), "confirmed");
  assert.deepEqual(await getCapacity(), [0, 1]);

  assert.equal(await rpc(winner, "sportmap_withdraw_slot", target), "withdrawn");
  assert.equal(await requestPosition(waiting, "goalkeeper"), "offered");
  assert.equal(await rpc(waiting, "sportmap_claim_waitlist", target), "confirmed");
  assert.deepEqual(await getCapacity(), [0, 1]);

  assert.equal(await rpc(host, "sportmap_reschedule_game", {
    ...target, target_venue_id: "sample-binh-thanh",
    local_start: new Date(Date.now() + 18 * 3600000).toISOString().slice(0, 16),
  }), "rescheduled");
  assert.equal(await requestPosition(waiting, "goalkeeper"), "stale");
  assert.deepEqual(await getCapacity(), [0, 1]);
  assert.equal(await rpc(field, "sportmap_reconfirm_slot", { ...target, expected_revision: 1 }), "confirmed");
  await db.query("update sportmap.participations set offer_expires_at = now() - interval '1 second' where game_id = $1 and player_id = $2",
    [game, waiting.actor.uuid]);
  await db.query("select sportmap.advance_waitlist($1)", [game]);
  assert.deepEqual(await getCapacity(), [1, 1]);
  assert.equal(await rpc(host, "sportmap_cancel_game", { target_game_id: game, reason: "weather" }), "cancelled");
  assert.equal(await requestPosition(outsider, "goalkeeper", 1), "unavailable");
 }, true);
 await check("Nine sport games create, accept an individual and keep other actors out of chat", async () => {
  const faker = new Faker({ locale: en, seed: 20261107 });
  const [host, participant, outsider] = await Promise.all([actor(67), actor(68), actor(69)]);
  const samples = [
    ["football", "sample-binh-thanh", { position: "goalkeeper" }, { cost: "shared" }],
    ["badminton", "sample-thao-dien", { format: "doubles" }, { cost: "estimate", amount: 60000, unit: "person" }],
    ["pickleball", "sample-thao-dien", { format: "rotation" }, { cost: "free" }],
    ["basketball", "sample-basketball", { format: "3v3" }, {}],
    ["tennis", "sample-tennis", { format: "singles" }, {}],
    ["running", "sample-running", {}, { distance_km: 5, pace_min: 390, pace_max: 460, multiple_paces: true }],
    ["cycling", "sample-cycling", { style: "social" }, { distance_km: 25, speed_min: 15, speed_max: 20, regroup: true }],
    ["swimming", "sample-swimming", { style: "technique" }, { duration: 60 }],
    ["billiards", "sample-billiards", { format: "carom-3" }, {}],
  ];
  for (const [sport, venue, choices, brief] of samples) {
    const request = randomUUID();
    const game = "game-" + request;
    manifest.games.push({ id: game, host: host.actor.uuid, initialSlots: 2, kind: "product-sport-" + sport });
    await saveManifest(state);
    assert.equal(await rpc(host, "sportmap_create_game_v2", {
      request_id: request, target_sport_id: sport, target_venue_id: venue,
      local_start: new Date(Date.now() + faker.number.int({min: 11, max: 18}) * 3600000).toISOString().slice(0, 16),
      slots: 2, game_level: "all", game_choices: choices, game_description: sport === "badminton" ? "Nhóm tuyển hai người TB/TB+ đánh đôi, giao cầu và di chuyển ổn định." : "Kèo thử theo môn", game_brief: brief,
    }), "created", sport);
    const target = { target_game_id: game, expected_revision: 0 };
    assert.equal(await rpc(participant, "sportmap_request_slot", target), "pending", sport);
    const approval = { ...target, target_player_id: participant.actor.uuid, approve: true };
    assert.equal(await rpc(outsider, "sportmap_decide_slot", approval), "forbidden", sport);
    assert.equal(await rpc(host, "sportmap_decide_slot", approval), "confirmed", sport);
    assert.equal(await rpc(outsider, "sportmap_game_thread_page", { target_game_id: game, before_message: null }), null, sport);
    assert.ok((await rpc(participant, "sportmap_my_conversations")).some(row => row.thread_id === game), sport);
  }
 }, true);
 await check("Private chat requires acceptance, retries insert once, blocking revokes history and sending",async()=>{
  const a=await actor(27), b=await actor(28), outsider=await actor(29), id=randomUUID();
  await db.query("update sportmap.player_profiles set visible=true where user_id=any($1::uuid[])",[[a.actor.uuid,b.actor.uuid]]);
  await db.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status) values($1,$2,$3,'badminton','pending')",[id,a.actor.uuid,b.actor.uuid]);
  const input={target_invite:id,message_text:"Tin nhắn QA",client_request_id:randomUUID()};
  assert.equal(await rpc(a,"sportmap_send_player_message",input),"unavailable");
  assert.equal(await rpc(outsider,"sportmap_answer_player_invite",{target_invite:id,answer:"accepted"}),"unavailable");
  assert.equal(await rpc(b,"sportmap_answer_player_invite",{target_invite:id,answer:"accepted"}),"saved");
  assert.equal(await rpc(a,"sportmap_send_player_message",input),"saved");
  assert.equal(await rpc(a,"sportmap_send_player_message",input),"saved");
  const thread=await rpc(b,"sportmap_player_thread_page",{target_invite:id,before_message:null});
  assert.equal(thread.page.messages.length,1);
  assert.equal(await rpc(outsider,"sportmap_player_thread_page",{target_invite:id,before_message:null}),null);
  assert.equal(await rpc(b,"sportmap_answer_player_invite",{target_invite:id,answer:"blocked"}),"saved");
  assert.equal(await rpc(a,"sportmap_player_thread_page",{target_invite:id,before_message:null}),null);
  assert.equal(await rpc(a,"sportmap_send_player_message",{...input,client_request_id:randomUUID()}),"unavailable");
 },true);
 await check("Expired invitation cannot be accepted",async()=>{
  const a=await actor(31), b=await actor(32), id=randomUUID();
  await db.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status,created_at) values($1,$2,$3,'badminton','pending',now()-interval '8 days')",[id,a.actor.uuid,b.actor.uuid]);
  assert.equal(await rpc(b,"sportmap_answer_player_invite",{target_invite:id,answer:"accepted"}),"unavailable");
 },true);
 await check("Moderation report deduplicates and only scoped moderator can resolve it",async()=>{
  const game=await create(87,2), player=await confirm(game,88), mod=await actor(98);
  const input={target_game_id:game.id,message_text:"Nội dung thử QA",client_request_id:randomUUID()};
  assert.equal(await rpc(game.owner,"sportmap_send_game_message",input),"saved");
  const [message]=await db.query("select id::text from sportmap.game_messages where game_id=$1",[game.id]);
  const report={content_kind:"game_message",content_id:message.id,report_reason:"spam"};
  assert.equal(await rpc(player,"sportmap_report_content",report),"saved");
  assert.equal(await rpc(player,"sportmap_report_content",report),"saved");
  const rows=await rpc(mod,"sportmap_moderation_queue");
  const item=rows.find(r=>r.target_id===message.id);
  assert.ok(item);assert.equal(rows.filter(r=>r.target_id===message.id).length,1);
  assert.equal(await rpc(player,"sportmap_resolve_report",{report_id:item.id,decision:"reviewed"}),"forbidden");
  assert.equal(await rpc(mod,"sportmap_resolve_report",{report_id:item.id,decision:"reviewed"}),"saved");
 },true);
 await check("Fresh password login and token refresh cannot substitute for OTP account deletion",async()=>{
  const a=await actor(92), password=randomBytes(30).toString("base64url");
  const admin=sdk(config,config.adminKey);
  assert.equal((await admin.auth.admin.updateUserById(a.actor.uuid,{password})).error,null);
  const client=sdk(config), signed=await client.auth.signInWithPassword({email:a.actor.email,password});
  assert.equal(signed.error,null);
  assert.equal((await client.rpc("sportmap_delete_my_account",{confirmation:"DELETE"})).data,"reauth");
  assert.equal((await client.auth.refreshSession()).error,null);
  assert.equal((await client.rpc("sportmap_delete_my_account",{confirmation:"DELETE"})).data,"reauth");
  assert.equal((await client.auth.getUser()).data.user.id,a.actor.uuid);
 },true);
}
