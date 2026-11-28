import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PgDialect } from "drizzle-orm/pg-core";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { emptyAssessment } from "../src/modules/games/sport-domain.ts";
import { parseSessionLocationForm, sessionLocationSchema } from "../src/modules/games/session-location.ts";
import { discoverGamesQuery, discoverVenuesQuery, discoveryPlacesQuery } from "../src/modules/map/discovery-query.ts";
import { gameSuggestionsQuery, venueSuggestionsQuery } from "../src/modules/map/suggestion-query.ts";
import { discoveryScope } from "../src/modules/map/discovery-cursor.ts";

const db = newDatabase();
const dialect = new PgDialect();
const host = randomUUID();
const player = randomUUID();
const admin = randomUUID();
const province = "can-tho";
const basePoint = { lng: 105.783, lat: 10.034 };
const meeting = { kind: "meeting", cityId: province, name: "Điểm hẹn Công viên Sông Hậu",
  address: "Lối vào công cộng ven sông", point: basePoint, publicAcknowledged: true };
const facility = { ...meeting, kind: "facility", name: "Sân Vợt Mẫu Cần Thơ" };
const area = { mode: "bounds", bounds: { west: 101.8, south: 7.8, east: 116, north: 23.5 } };
let start;
let movedStart;

async function asRole(role, who, callback) {
  await db.exec("begin");
  try {
    await db.exec("set local role " + role);
    if (who) await db.query("select set_config('request.jwt.claim.sub',$1,true)", [who]);
    const output = await callback();
    await db.exec("commit");
    return output;
  } catch (error) {
    await db.exec("rollback");
    throw error;
  }
}

async function rpc(name, args) {
  const params = args.map((_, index) => "$" + (index + 1)).join(",");
  return (await db.query("select public." + name + "(" + params + ") as result", args)).rows[0].result;
}

function createArgs(sport, location, request = randomUUID(), options = {}) {
  return [request, "VN", sport, JSON.stringify(location), options.start ?? start,
    3, "all", "{}", "", JSON.stringify(options.brief ?? {}), null,
    JSON.stringify(emptyAssessment(sport, "game")), null, null];
}

async function asReader(statement) {
  const query = dialect.sqlToQuery(statement);
  return asRole("sportmap_discovery_reader", null, async () => (await db.query(query.sql, query.params)).rows);
}

before(async () => {
  await initializeDatabase(db, { through: "20261118000200_venue_proposals.sql" });
  const stored = (await db.query("select to_jsonb(g) as value from sportmap.games g order by g.id")).rows;
  const migration = new URL("../../../supabase/migrations/20261119000100_v5_session_locations.sql", import.meta.url);
  await db.exec(await readFile(migration, "utf8"));
  assert.deepEqual((await db.query("select to_jsonb(g) as value from sportmap.games g order by g.id")).rows, stored);
  await db.exec("update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true");
  for (const id of [host, player, admin]) {
    await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())", [id, id + "@example.test"]);
  }
  await db.query("insert into sportmap.administrators(user_id) values($1)", [admin]);
  const [times] = (await db.query("select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') as start,to_char((now()+interval '2 days') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') as moved")).rows;
  start = times.start;
  movedStart = times.moved;
});
after(() => db.close());

test("a host must supply a typed location, explicit public consent and a finite pin", () => {
  const fd = new FormData();
  for (const [key, value] of Object.entries({
    location_kind: "meeting", location_city_id: province, location_name: meeting.name,
    location_address: meeting.address, location_lng: "105,783", location_lat: "10.034", location_ack: "on",
  })) fd.set(key, value);
  assert.deepEqual(parseSessionLocationForm(fd).data, meeting);
  fd.delete("location_ack");
  assert.equal(parseSessionLocationForm(fd).success, false);
  fd.set("location_ack", "on");
  fd.set("location_lat", "");
  assert.equal(parseSessionLocationForm(fd).success, false);
  assert.equal(sessionLocationSchema.safeParse({ ...meeting, deviceGps: true }).success, false);
});

test("G03/G04: create and discover a meeting and an unlisted facility without publishing a catalog venue", async () => {
  const create = args => asRole("authenticated", host, () => rpc("sportmap_create_session", args));
  const args = createArgs("running", meeting);
  const meetingId = "game-" + args[0];
  assert.equal(await create(args), "forbidden", "migration must default off");
  await db.exec("update sportmap.countries set session_locations_enabled=true where code='VN'");
  await asRole("anon", null, () => assert.rejects(() => rpc("sportmap_create_session", args), /permission denied/));
  assert.equal(await create(createArgs("tennis", meeting)), "invalid_location");
  assert.equal(await create(createArgs("running", { ...meeting, point: { ...basePoint, lat: 21 } })), "invalid_location");
  assert.equal(await create(createArgs("running", { ...meeting, publicAcknowledged: false })), "invalid_location");
  assert.equal(await create(createArgs("tennis", facility, randomUUID(), { brief: { booking: "host-confirmed" } })), "invalid_brief");
  assert.equal(await create(args), "created");
  assert.equal(await create(args), "created");
  assert.equal(await create(createArgs("running", { ...meeting, address: "Cổng khác cùng khu vực" }, args[0])), "invalid");

  const courtArgs = createArgs("tennis", facility);
  const facilityId = "game-" + courtArgs[0];
  assert.equal(await create(createArgs("tennis", facility, randomUUID(), { start: "1900-01-01 12:00" })), "invalid");
  assert.equal(await create(courtArgs), "created");
  assert.equal(await create(courtArgs), "created");
  const search = { area, query: "cong vien song hau", sportId: "running" };
  const results = await asReader(discoverGamesQuery("VN", search, new Date(), undefined, true, true));
  assert.deepEqual(results.map(row => row.game.id), [meetingId]);
  assert.equal(results[0].game.venue.kind, "meeting");
  assert.deepEqual(results[0].game.venue.point, basePoint);
  assert.deepEqual(await asReader(discoverGamesQuery("VN", search, new Date(), undefined, true)), []);
  const radius = { mode: "radius", center: basePoint, radiusKm: 1 };
  assert.equal((await asReader(discoverGamesQuery("VN", { area: radius, sportId: "tennis" }, new Date(), undefined, true, true)))[0].game.id, facilityId);
  assert.notEqual(discoveryScope("games", "VN", search), discoveryScope("games", "VN", search, true));
  assert.notEqual(discoveryScope("venues", "VN", search), discoveryScope("venues", "VN", search, true));
  assert.deepEqual(await asReader(discoverVenuesQuery("VN", { area, query: "san vot mau can tho" })), []);
  assert.equal((await asReader(gameSuggestionsQuery("VN", "san vot mau can tho", "tennis", true)))[0].id, facilityId);
  const executeUnscoped = async statement => {
    const query = dialect.sqlToQuery(statement);
    return (await db.query(query.sql, query.params)).rows;
  };
  const facilityName = "san vot mau can tho";
  assert.deepEqual(await executeUnscoped(discoverVenuesQuery("VN", { area, query: facilityName }, undefined, true)), []);
  assert.deepEqual(await executeUnscoped(venueSuggestionsQuery("VN", facilityName, undefined, true)), []);
  assert.deepEqual(await executeUnscoped(discoveryPlacesQuery("VN", ["san", "vot", "mau", "can", "tho"], true)), []);
  assert.deepEqual(await executeUnscoped(discoverGamesQuery("VN", search, new Date(), undefined, true, false, true)), []);
  assert.deepEqual(await executeUnscoped(gameSuggestionsQuery("VN", facilityName, "tennis", false, true)), []);

  const place = await asRole("authenticated", host, () => rpc("sportmap_session_location", [facilityId]));
  assert.equal(place.kind, "facility");
  assert.equal(await asRole("authenticated", player, () => rpc("sportmap_session_location", [facilityId])), null);
  await asRole("sportmap_discovery_reader", null, async () => {
    assert.equal((await db.query("select id from sportmap.venues where id=$1", [place.venueId])).rows.length, 0);
    const facts = (await db.query("select sportmap.public_game_facts($1) as facts", [facilityId])).rows[0].facts;
    assert.equal(facts.location_kind, "facility");
    assert.deepEqual(facts.location_point, basePoint);
    assert.ok(!JSON.stringify(facts).includes(host));
  });
  assert.equal(await create(createArgs("tennis", { kind: "catalog", venueId: place.venueId })), "invalid_location");
  await assert.rejects(db.query("insert into sportmap.venue_sports values($1,'tennis')", [place.venueId]), /session_location_is_not_catalog/);

  const queue = await asRole("authenticated", admin, () => rpc("sportmap_venue_proposal_queue", [null]));
  const proposed = queue.filter(row => row.origin === "session");
  assert.equal(proposed.length, 1);
  assert.equal(proposed[0].session_venue_id, place.venueId);
  assert.equal(proposed[0].source_url, null);
  assert.equal(await asRole("authenticated", player, () => rpc("sportmap_venue_proposal_queue", [null])), null);
  const review = { note: "Kiểm tra dữ liệu sân thử nghiệm", name: facility.name,
    address: facility.address, city_id: province, ...basePoint, sports: ["tennis"],
    licence: "CC0", public_access_confirmed: true };
  assert.equal(await asRole("authenticated", admin, () => rpc("sportmap_review_venue_proposal",
    [proposed[0].id, 0, "publish", JSON.stringify(review)])), "invalid");
  assert.equal(await asRole("authenticated", admin, () => rpc("sportmap_review_venue_proposal",
    [proposed[0].id, 0, "publish", JSON.stringify({ ...review, source_url: "https://example.test/proof" })])), "saved");
  assert.equal((await asReader(discoverVenuesQuery("VN", { area, query: "san vot mau can tho" }))).length, 1);
});

test("G09/G19/G26: relocation records one revision, preserves the old pin and plays safely through app rollback", async () => {
  const args = createArgs("running", { ...meeting, name: "Điểm hẹn QA đổi lịch" });
  const game = "game-" + args[0];
  assert.equal(await asRole("authenticated", host, () => rpc("sportmap_create_session", args)), "created");
  assert.equal(await asRole("authenticated", player, () => rpc("sportmap_request_slot_v2", [game, 0, null])), "pending");
  assert.equal(await asRole("authenticated", host, () => rpc("sportmap_decide_slot", [game, player, true, 0])), "confirmed");
  const moveArgs = [randomUUID(), game, 0, JSON.stringify({ ...meeting, point: { lng: 105.786, lat: 10.038 } }), movedStart, args[11]];
  const move = (actor, values) => asRole("authenticated", actor, () => rpc("sportmap_reschedule_session", values));
  assert.equal(await move(player, moveArgs), "forbidden");
  assert.equal(await move(host, [...moveArgs.slice(0, -1), null]), "invalid", "cannot clear a stored AA domain");
  assert.equal(await move(host, moveArgs), "rescheduled");
  assert.equal(await move(host, moveArgs), "rescheduled");
  assert.equal(await move(host, [randomUUID(), ...moveArgs.slice(1)]), "stale");
  const [history] = (await db.query("select extensions.st_x(v.point) as lng,h.revision,h.sport_domain from sportmap.game_schedule_history h join sportmap.venues v on v.id=h.venue_id where h.game_id=$1", [game])).rows;
  assert.deepEqual(history, { lng: basePoint.lng, revision: 0, sport_domain: JSON.parse(args[11]) });
  const [participant] = (await db.query("select status from sportmap.participations where game_id=$1 and player_id=$2", [game, player])).rows;
  assert.equal(participant.status, "needs_reconfirmation");
  assert.equal((await db.query("select count(*)::int as n from sportmap.game_events where game_id=$1 and kind='GameRescheduled'", [game])).rows[0].n, 1);
  const rollback = new URL("../../../supabase/rollback/20261119000100_v5_session_locations.sql", import.meta.url);
  await db.exec(await readFile(rollback, "utf8"));
  assert.equal(await asRole("authenticated", host, () => rpc("sportmap_create_session", createArgs("running", meeting))), "forbidden");
  assert.equal(await asRole("authenticated", player, () => rpc("sportmap_reconfirm_slot", [game, 1])), "confirmed");
  const original = createArgs("tennis", facility);
  assert.equal(await asRole("authenticated", host, () => rpc("sportmap_create_game_v3",
    [original[0], "tennis", "sample-tennis", start, 3, "all", "{}", "", "{}", null, original[11], null, null])), "created");
  assert.equal((await db.query("select count(*)::int as n from sportmap.game_schedule_history where game_id=$1", [game])).rows[0].n, 1);
});
