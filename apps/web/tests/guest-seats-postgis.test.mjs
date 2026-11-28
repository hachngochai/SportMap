import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { emptyAssessment } from "../src/modules/games/sport-domain.ts";

const db = newDatabase();
const host = randomUUID();
const guest = randomUUID();
const other = randomUUID();

async function actor(user, action) {
  return db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user]);
    return action(tx);
  });
}

async function rpc(user, statement, args = []) {
  return actor(user, async tx => (await tx.query("select " + statement + " as result", args)).rows[0].result);
}

async function gameWithSeats(game, goalkeeper, outfield) {
  await db.query("insert into sportmap.games (id,sport_id,venue_id,title_vi,title_en,host_user_id,starts_at,open_slots,goalkeeper_slots,outfield_slots,level,fee_minor,status) values($1,'football','sample-binh-thanh','Buổi thử quota','Quota fixture',$2,now()+interval '1 day',$3,$4,$5,'all',0,'open')",
    [game, host, goalkeeper + outfield, goalkeeper, outfield]);
}
const reserve = (game, revision, seat, name, position, who = host) => rpc(who,
  "public.sportmap_reserve_guest_seat($1,$2,$3,$4,$5)", [game, revision, seat, name, position]);
const mint = (game, revision, seat, token) => rpc(host,
  "public.sportmap_link_guest_seat($1,$2,$3,$4)", [game, revision, seat, token]);
const claim = (game, token, who = guest) => rpc(who, "public.sportmap_claim_guest_seat($1,$2)", [game, token]);
const available = async (game) => (await db.query("select open_slots from sportmap.games where id=$1", [game])).rows[0].open_slots;

before(async () => {
  await initializeDatabase(db);
  await db.exec("update sportmap.countries set session_locations_enabled=true,game_chat_enabled=true,core_features_enabled=true where code='VN'");
  for (const id of [host, guest, other]) {
    await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())", [id, id + "@example.test"]);
  }
});
after(() => db.close());

test("G09/G19: configured capacity preserves recruitable rooms, validates guest totals and revises existing reservations", async () => {
  await db.exec("update sportmap.aa_capability set ready=true,profile_policy=true");
  const request = randomUUID();
  const game = "game-" + request;
  const plan = { participantLimit: 5, simultaneous: 2, hostPlays: true };
  const date = (await db.query("select date_trunc('minute',now() at time zone 'Asia/Ho_Chi_Minh')+interval '1 day' as date")).rows[0].date;
  const args = [request, "VN", "football", '{"kind":"catalog","venueId":"sample-binh-thanh"}', date, 2, "all", "{}", "", "{}", null,
    JSON.stringify(emptyAssessment("football", "game")), 1, 1, JSON.stringify(plan), '["outfield","outfield"]'];
  const create = params => rpc(host, "public.sportmap_create_session_v2(" + params.map((_, n) => "$" + (n + 1)).join(",") + ")", params);
  assert.equal(await create(args), "created");
  assert.equal(await create(args), "created");
  assert.equal(await create([...args.slice(0, -2), JSON.stringify({ ...plan, participantLimit: 6 }), args.at(-1)]), "invalid_capacity");
  const data = await rpc(host, "public.sportmap_game_capacity($1)", [game]);
  assert.deepEqual(data, { plan, openSlots: 2, allocated: 2, revision: 0 });
  assert.equal(await rpc(guest, "public.sportmap_game_capacity($1)", [game]), null);
  assert.equal(await rpc(guest, "public.sportmap_request_slot_v2($1,0,'goalkeeper')", [game]), "pending");
  assert.equal(await rpc(host, "public.sportmap_decide_slot($1,$2,true,0)", [game, guest]), "confirmed");

  const update = (values, id) => rpc(host, "public.sportmap_update_session_capacity($1,0,$2,$3)", [game, id, JSON.stringify(values)]);
  assert.equal(await update({ ...plan, participantLimit: 3 }, randomUUID()), "invalid_capacity");
  const id = randomUUID();
  assert.equal(await update({ ...plan, participantLimit: 6 }, id), "rescheduled");
  assert.equal(await update({ ...plan, participantLimit: 6 }, id), "rescheduled");
  const [after] = (await db.query("select status from sportmap.participations where game_id=$1 and player_id=$2", [game, guest])).rows;
  assert.equal(after.status, "needs_reconfirmation");
  assert.equal((await db.query("select count(*)::int n from sportmap.game_schedule_history where game_id=$1", [game])).rows[0].n, 1);
});


test("G07: holds use the same position capacity, grant chat only after claim, and are safe to retry", async () => {
  const game = "test-guest-ledger";
  await gameWithSeats(game, 1, 2);
  const seat = randomUUID();
  const token = randomUUID();
  assert.equal(await reserve(game, 0, seat, "Khách A", "goalkeeper", guest), "forbidden");
  assert.equal(await reserve(game, 0, seat, "Khách A", null), "invalid");
  assert.equal(await reserve(game, 0, seat, "Khách A", "goalkeeper"), "saved");
  assert.equal(await reserve(game, 0, seat, "Khách A", "goalkeeper"), "saved");
  assert.equal(await reserve(game, 0, randomUUID(), "Khách B", "goalkeeper"), "full");
  assert.equal(await available(game), 2);
  assert.equal(await rpc(guest, "public.sportmap_game_guests($1)", [game]), null);
  assert.equal(await rpc(guest, "public.sportmap_can_use_game_chat($1)", [game]), false);
  assert.equal(await mint(game, 0, seat, token), "saved");
  const list = await rpc(host, "public.sportmap_game_guests($1)", [game]);
  assert.equal(list.positions.goalkeeper.open, 0);
  assert.equal(list.seats[0].state, "held");
  assert.ok(list.seats[0].linkExpiresAt);
  assert.ok(!JSON.stringify(list).includes(token));

  assert.equal(await claim(game, token), "linked");
  assert.equal(await claim(game, token), "linked");
  assert.equal(await claim(game, token, other), "unavailable");
  assert.equal(await available(game), 2);
  assert.equal(await rpc(guest, "public.sportmap_can_use_game_chat($1)", [game]), true);
  assert.deepEqual((await db.query("select status,recruitment_position from sportmap.participations where game_id=$1", [game])).rows,
    [{ status: "confirmed", recruitment_position: "goalkeeper" }]);
  assert.equal((await db.query("select count(*)::int as n from sportmap.game_events where game_id=$1 and kind='PlayerJoined'", [game])).rows[0].n, 1);
});

test("G07/G19: a confirmed account already holding a seat frees the duplicate guest hold exactly once", async () => {
  const game = "test-guest-already-confirmed";
  await gameWithSeats(game, 1, 2);
  const seat = randomUUID();
  const token = randomUUID();
  assert.equal(await rpc(guest, "public.sportmap_request_slot_v2($1,0,'outfield')", [game]), "pending");
  assert.equal(await rpc(host, "public.sportmap_decide_slot($1,$2,true,0)", [game, guest]), "confirmed");
  assert.equal(await reserve(game, 0, seat, "Khách đã xin", "goalkeeper"), "saved");
  assert.equal(await available(game), 1);
  assert.equal(await mint(game, 0, seat, token), "saved");
  assert.equal(await claim(game, token), "linked");
  assert.equal(await claim(game, token), "linked");
  assert.equal(await available(game), 2);
  assert.equal((await rpc(host, "public.sportmap_game_guests($1)", [game])).positions.goalkeeper.open, 1);
});

test("G08/G09: stale and expired guest links never grant access, with host-only idempotent release", async () => {
  const game = "test-guest-revision";
  await gameWithSeats(game, 1, 1);
  const seat = randomUUID();
  const token = randomUUID();
  assert.equal(await reserve(game, 0, seat, "Khách đã hẹn", "outfield"), "saved");
  assert.equal(await mint(game, 0, seat, token), "saved");
  await db.query("update sportmap.games set schedule_revision=1 where id=$1", [game]);
  assert.equal(await claim(game, token), "stale");
  const newToken = randomUUID();
  assert.equal(await mint(game, 1, seat, newToken), "saved");
  assert.equal(await claim(game, token), "unavailable");
  await db.query("update sportmap.game_guest_seats set link_expires_at=now()-interval '1 minute' where id=$1", [seat]);
  assert.equal(await claim(game, newToken), "expired");
  assert.equal(await rpc(guest, "public.sportmap_release_guest_seat($1,1,$2)", [game, seat]), "forbidden");
  assert.equal(await rpc(host, "public.sportmap_release_guest_seat($1,1,$2)", [game, seat]), "released");
  assert.equal(await rpc(host, "public.sportmap_release_guest_seat($1,1,$2)", [game, seat]), "released");
  assert.equal(await available(game), 2);
  assert.equal(await rpc(guest, "public.sportmap_can_use_game_chat($1)", [game]), false);
});
