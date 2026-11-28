import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { gameHandover } from "../src/modules/games/handover.ts";
import { signInDestination } from "../src/modules/auth/destination.ts";
import { presetAssessment, sessionGamePreset } from "../src/modules/games/session-presets.ts";

test("G14: a confirmed participant consents and takes over without duplicating seats, while former access is revoked", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  await db.exec("update sportmap.countries set session_locations_enabled=true,core_features_enabled=true,game_inbox_enabled=true,waitlist_enabled=true where code='VN'; "
    + "update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true");
  const [host, receiver, player, visitor] = Array.from({ length: 4 }, () => randomUUID());
  await db.query("insert into auth.users(id) values($1),($2),($3),($4)", [host, receiver, player, visitor]);
  const rpc = (actor, command, values = [], otp = false) => db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    if (otp) await tx.exec("select set_config('request.jwt.claims', jsonb_build_object('iat',extract(epoch from now())::bigint,"
      + "'amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch from now())::bigint)))::text,true)");
    return (await tx.query("select public." + command + "(" + values.map((_, i) => "$" + (i + 1)).join(",") + ") as result", values)).rows[0].result;
  });
  const [{ starts, moved }] = (await db.query(`select
    to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') starts,
    to_char((now()+interval '2 days') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') moved`)).rows;
  const domain = JSON.stringify(presetAssessment("football", sessionGamePreset("football", "recruit")));
  const create = async (hostPlays, title) => {
    const request = randomUUID();
    assert.equal(await rpc(host, "sportmap_create_preset_session", [request, "VN", "football",
      '{"kind":"catalog","venueId":"sample-binh-thanh"}', starts, 2, "all", "{}", "", "{}", null, domain, null, null,
      JSON.stringify({ participantLimit: hostPlays ? 4 : 3, simultaneous: 3, hostPlays }), "[null]", "recruit", 1, title]), "created");
    return "game-" + request;
  };
  const game = await create(false, "Bàn giao kèo QA");
  const overlap = await create(true, "Chủ cũ tham gia QA");
  assert.equal(signInDestination("/games/" + game + "/handover"), "/games/" + game + "/handover");
  const confirm = async (target, participant, revision) => {
    assert.equal(await rpc(participant, "sportmap_request_slot_v2", [target, revision, null]), "pending");
    assert.equal(await rpc(host, "sportmap_decide_slot", [target, participant, true, revision]), "confirmed");
  };
  await confirm(game, receiver, 0);
  await confirm(game, player, 0);
  await confirm(overlap, receiver, 0);
  const ask = (actor, gameId, expected, key, operation, candidate = null) =>
    rpc(actor, "sportmap_manage_game_handover", [gameId, expected, key, operation, candidate]);
  const stale = randomUUID(), offer = randomUUID(), otherOffer = randomUUID();
  assert.equal(await ask(host, game, 0, stale, "offer", visitor), "unavailable");
  assert.equal(await ask(player, game, 0, stale, "offer", receiver), "unavailable");
  assert.equal(await ask(host, game, 0, stale, "offer", receiver), "offered");
  assert.equal(await rpc(host, "sportmap_reschedule_session", [randomUUID(), game, 0, null, moved, domain]), "rescheduled");
  assert.equal(await ask(receiver, game, 0, stale, "accept"), "stale");
  assert.equal(await rpc(receiver, "sportmap_reconfirm_slot", [game, 1]), "confirmed");
  assert.equal(await rpc(player, "sportmap_reconfirm_slot", [game, 1]), "confirmed");
  assert.equal(await rpc(visitor, "sportmap_game_handover", [game]), null);
  const active = gameHandover.parse(await rpc(host, "sportmap_game_handover", [game]));
  assert.deepEqual(new Set(active.candidates.map(row => row.id)), new Set([receiver, player]));
  const [{ id: guestSeat }] = (await db.query("select id from sportmap.game_guest_seats where game_id=$1", [game])).rows;
  const guestLink = randomUUID();
  assert.equal(await rpc(host, "sportmap_link_guest_seat", [game, 1, guestSeat, guestLink]), "saved");
  assert.equal(await ask(host, game, 1, offer, "offer", receiver), "offered");
  assert.equal(await ask(host, game, 1, offer, "offer", receiver), "offered");
  assert.equal(await ask(host, game, 1, otherOffer, "offer", player), "pending");
  assert.equal(await ask(player, game, 1, offer, "accept"), "unavailable");
  assert.equal((gameHandover.parse(await rpc(receiver, "sportmap_game_handover", [game]))).offer.incoming, true);
  assert.equal(await ask(receiver, game, 1, offer, "accept"), "saved");
  assert.equal(await ask(receiver, game, 1, offer, "accept"), "saved");
  assert.equal(await rpc(host, "sportmap_is_game_host", [game]), false);
  assert.equal(await rpc(receiver, "sportmap_is_game_host", [game]), true);
  assert.equal(await rpc(visitor, "sportmap_claim_guest_seat", [game, guestLink]), "unavailable");
  const judge = async key => (await db.query(`select g.host_user_id,g.status,g.open_slots,c.host_plays,
    x.held_allocations from sportmap.games g join sportmap.session_capacity c on c.game_id=g.id
    cross join lateral sportmap.session_slot_usage(g.id) x where g.id=$1`, [key])).rows[0];
  assert.deepEqual(await judge(game), { host_user_id: receiver, status: "open", open_slots: 0, host_plays: true, held_allocations: 2 });
  const oldHostPlays = randomUUID();
  assert.equal(await ask(host, overlap, 0, oldHostPlays, "offer", receiver), "offered");
  assert.equal(await ask(receiver, overlap, 0, oldHostPlays, "accept"), "saved");
  assert.deepEqual(await judge(overlap), { host_user_id: receiver, status: "open", open_slots: 2, host_plays: true, held_allocations: 1 });

  const notice = (person, kind) => db.query("select count(*)::int n from sportmap.user_notifications where recipient_id=$1 and kind=$2 and target_path=$3",
    [person, kind, "/games/" + game]).then(result => result.rows[0].n);
  assert.equal(await notice(player, "game_ownership_changed"), 1);
  assert.equal(await notice(host, "game_ownership_changed"), 1);
  assert.equal(await rpc(host, "sportmap_delete_my_account", ["DELETE"], true), "deleted");
  assert.equal((await judge(game)).status, "open");
  assert.equal(await rpc(receiver, "sportmap_delete_my_account", ["DELETE"], true), "deleted");
  assert.equal((await judge(game)).status, "cancelled");
  const [cancelled] = (await db.query(`select count(*)::int n from sportmap.game_events e join sportmap.game_inbox i on i.event_id=e.id
    where e.game_id=$1 and e.kind='GameCancelled' and i.recipient_id=$2`, [game, player])).rows;
  assert.equal(cancelled.n, 1);
});
