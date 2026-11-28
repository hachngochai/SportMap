import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PgDialect } from "drizzle-orm/pg-core";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { cyclingAssessment, cyclingFromForm, cyclingPlan } from "../src/modules/games/cycling/plan.ts";
import { briefSchema } from "../src/modules/games/session-brief.ts";
import { emptyAssessment } from "../src/modules/games/sport-domain.ts";
import { searchMatchKind } from "../src/modules/games/search-criteria.ts";
import { discoverGamesQuery } from "../src/modules/map/discovery-query.ts";

const track = { shape: "one-way", finish: "Bến phà công cộng", gatherBefore: 15, turnaround: "", landmark: "Qua cầu nhỏ",
  link: "https://example.test/ride", regroup: "no-drop", regroupAt: "", leader: "An", sweep: "Hà",
  returnEarly: "Báo trong chat trước khi tách đoàn" };
const paceA = { id: randomUUID(), label: "Tập làm quen", range: { low: 170, high: 205 }, distanceMeters: 20000, lead: "Dung", quota: 1 };
const paceB = { id: randomUUID(), label: "Đi đều", range: { low: 250, high: 300 }, distanceMeters: null, lead: "Minh", quota: null };
const social = { version: 1, program: "social", route: track, distanceMeters: 45000, expectedMinutes: 170,
  speed: { kind: "groups", basis: "moving-average", groups: [paceA, paceB] }, bikes: ["road", "hybrid"], electric: "host-review",
  terrain: "flat", technical: null, elevation: { meters: 120, source: "Bản ghi khảo sát" }, rest: "Trạm nước ven sông",
  returnTrip: "Xe buýt tuyến địa phương", waypoint: { label: "Cổng công viên", afterStartMinutes: 35 },
  gear: ["helmet", "lights", "water", "repair-kit"], support: "peer-repair", firstGroupRide: true, feeIncludes: "Nước uống",
  rental: { name: "Đơn vị thuê QA", link: "https://example.test/rental", advance: "Hỏi trước một ngày" } };
const mtb = { ...social, program: "mtb", technical: "technical", terrain: "mixed", bikes: ["mtb"], electric: "excluded",
  speed: { kind: "range", basis: "rolling", range: { low: 200, high: 240 } } };

test("CY01/CY03/CY04: speed basis, precision, technical scope and return logistics", () => {
  const form = new FormData();
  for (const [field, value] of Object.entries({ ride_program: "road", ride_distance: "45,125", ride_minutes: "170",
    ride_speed_kind: "range", ride_speed_basis: "moving-average", ride_speed_low: "25,1", ride_speed_high: "27.3",
    ride_bike: "road", ride_electric: "excluded", ride_terrain: "flat", ride_support: "self",
    route_shape: "loop", route_gather: "10", route_regroup: "own-pace" })) form.set(field, value);
  const parsed = cyclingFromForm(form);
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.distanceMeters, 45125);
  assert.deepEqual(parsed.data.speed, { kind: "range", basis: "moving-average", range: { low: 251, high: 273 } });
  form.set("ride_speed_low", "25.153");
  assert.equal(cyclingFromForm(form).success, false);
  assert.equal(briefSchema("cycling").safeParse({ cycling: social, speed_min: 25, speed_max: 30 }).success, false);
});

test("CY01–CY06: preserve V4, filter through PostGIS, keep entry approvals and revisions in one ledger", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db, { through: "20261119003300_v5_running_route_changes.sql" });
  await db.exec("update sportmap.countries set session_locations_enabled=true,core_features_enabled=true,game_inbox_enabled=true,waitlist_enabled=true where code='VN'; "
    + "update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true");
  const [host, first, second, guest, outsider] = Array.from({ length: 5 }, () => randomUUID());
  for (const id of [host, first, second, guest, outsider]) await db.query("insert into auth.users(id) values($1)", [id]);
  const [anchor] = (await db.query("select venue_id from sportmap.venue_sports where sport_id='cycling' order by venue_id limit 1")).rows;
  const old = { ...emptyAssessment("cycling"), metrics: { speedMin: 20, speedMax: 25, distanceKm: 45 } };
  const oldBrief = { distance_km: 45, speed_min: 20, speed_max: 25 };
  await db.query("insert into sportmap.games(id,sport_id,venue_id,host_user_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,sport_domain,brief) "
    + "values('qa-legacy-cycle','cycling',$1,$2,'Chuyến xe cũ QA','QA legacy ride',now()+interval '1 day',2,'all',0,'open',$3,$4)",
    [anchor.venue_id, host, JSON.stringify(old), JSON.stringify(oldBrief)]);
  for (const name of ["20261119003400_v5_cycling_plans.sql", "20261119003500_v5_cycling_entries.sql", "20261119003600_v5_cycling_route_changes.sql"]) {
    await db.exec(await readFile(new URL("../../../supabase/migrations/" + name, import.meta.url), "utf8"));
  }
  assert.deepEqual((await db.query("select brief,sport_domain from sportmap.games where id='qa-legacy-cycle'")).rows[0],
    { brief: oldBrief, sport_domain: old });

  const as = (role, actor, sql, args = []) => db.transaction(async tx => {
    await tx.exec("set local role " + role);
    if (actor) await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query(sql, args)).rows;
  });
  const rpc = async (actor, name, ...args) =>
    (await as("authenticated", actor, "select public." + name + "(" + args.map((_, i) => "$" + (i + 1)).join(",") + ") value", args))[0].value;

  const malformed = [
    { ...social, route: { ...track, sweep: "" } }, { ...social, returnTrip: "" },
    { ...social, bikes: ["hybrid", "hybrid"] }, { ...mtb, speed: { ...mtb.speed, basis: "mph" } },
    { ...social, rental: { ...social.rental, link: "https://operator:admin@example.test/rent" } },
    { ...social, waypoint: { ...social.waypoint, afterStartMinutes: 170 } },
    { ...social, speed: { ...social.speed, groups: [paceA, { ...paceA, id: paceA.id.toUpperCase() }] } },
  ];
  for (const [plan, expected] of [[social, true], [mtb, true], ...malformed.map(value => [value, false])]) {
    assert.equal(cyclingPlan.safeParse(plan).success, expected, JSON.stringify(plan));
    assert.equal((await db.query("select sportmap.valid_cycling_plan($1) value", [JSON.stringify(plan)])).rows[0].value,
      expected, JSON.stringify(plan));
  }

  const [time] = (await db.query("select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') starts")).rows;
  const location = { kind: "meeting", cityId: "can-tho", name: "Bờ kè xuất phát QA", address: "Ngã ba ven sông",
    point: { lng: 105.783, lat: 10.034 }, publicAcknowledged: true };
  const create = async ({ plan, format = "road", preset = plan.program, id = randomUUID(), limit = 3 }) => [
    await rpc(host, "sportmap_create_preset_session", id, "VN", "cycling", JSON.stringify(location), time.starts, limit,
      "all", "{}", "", JSON.stringify({ cycling: plan, cost: "shared" }), null, JSON.stringify(cyclingAssessment(plan, format)),
      null, null, JSON.stringify({ participantLimit: limit, simultaneous: limit, hostPlays: false }), "[]", preset, 1, "Chuyến xe ven sông QA " + preset),
    "game-" + id,
  ];
  const requestId = randomUUID();
  const [created, id] = await create({ plan: social, id: requestId });
  assert.equal(created, "created");
  assert.deepEqual(await create({ plan: social, id: requestId }), ["created", id]);
  assert.equal((await create({ plan: mtb }))[0], "invalid_cycling");
  assert.equal((await create({ plan: social, preset: "road" }))[0], "invalid_preset");
  const [mtbStatus, mtbId] = await create({ plan: mtb, format: "mtb" });
  assert.equal(mtbStatus, "created");

  const area = { mode: "radius", center: location.point, radiusKm: 1 };
  const find = async filter => {
    const q = new PgDialect().sqlToQuery(discoverGamesQuery("VN", { area, sportId: "cycling", query: "chuyen xe ven song qa", ...filter }, new Date(), undefined, true, true));
    return as("sportmap_discovery_reader", null, q.sql, q.params);
  };
  const all = await find({});
  assert.deepEqual(new Set(all.map(row => row.game.id)), new Set([id, mtbId]));
  assert.ok(all.every(row => row.game.venue.point.lng === location.point.lng));
  const good = { version: 2, sportId: "cycling", context: { bike: "hybrid", regroup: "no-drop" },
    metrics: { speedMin: 19, speedMax: 20, distanceKm: 22 } };
  for (const criteria of [good, { ...good, context: { bike: "gravel" } }, { ...good, context: { regroup: "own-pace" } },
    { ...good, metrics: { speedMin: 28, speedMax: 29, distanceKm: 22 } }]) {
    const expected = criteria === good ? [id] : [];
    assert.deepEqual((await find({ criteria })).map(row => row.game.id), expected);
    assert.deepEqual(all.filter(row => searchMatchKind(row.game, criteria)).map(row => row.game.id), expected);
  }
  assert.deepEqual((await find({ endurance: { sport: "cycling", distanceKm: 22, target: 19.5 } })).map(row => row.game.id), [id]);
  assert.deepEqual(await find({ area: { ...area, center: { lng: 105.612, lat: 10.084 } } }), []);

  const entry = (actor, revision, bike, electric, arrival, group, op = "request", target = id) =>
    rpc(actor, "sportmap_set_cycling_entry", target, revision, bike, electric, arrival, group, op);
  assert.equal(await rpc(first, "sportmap_request_slot", id, 0), "cycling_entry_required");
  assert.equal(await rpc(first, "sportmap_set_activity_group", id, 0, paceA.id, "request"), "cycling_entry_required");
  assert.equal(await entry(first, 0, "gravel", false, "start", paceA.id), "cycling_bike_unavailable");
  assert.equal(await entry(first, 0, "mtb", true, "start", null, "request", mtbId), "cycling_bike_unavailable");
  assert.equal(await entry(first, 0, "hybrid", true, "waypoint", paceA.id), "pending");
  assert.equal(await entry(first, 0, "hybrid", true, "waypoint", paceA.id), "pending");
  assert.deepEqual(await rpc(first, "sportmap_host_cycling_entries"), []);
  const [review] = await rpc(host, "sportmap_host_cycling_entries");
  assert.deepEqual(review, { gameId: id, playerId: first, bike: "hybrid", electric: true, arrival: "waypoint", waypoint: "Cổng công viên",
    title: "Chuyến xe ven sông QA social", review: null, reviewToken: null, revision: 0 });
  await assert.rejects(as("authenticated", outsider, "select * from sportmap.cycling_entries"), /permission denied/);
  const count = async () => (await db.query("select open_slots from sportmap.games where id=$1", [id])).rows[0].open_slots;
  assert.equal(await count(), 3);
  assert.equal(await rpc(second, "sportmap_decide_slot", id, first, true, 0), "forbidden");
  assert.equal(await rpc(host, "sportmap_decide_slot", id, first, true, 0), "confirmed");
  assert.equal(await count(), 2);
  assert.equal(await entry(second, 0, "road", false, "start", paceA.id), "activity_group_full");
  assert.equal(await entry(second, 0, "road", false, "start", paceB.id), "pending");
  assert.equal(await rpc(host, "sportmap_decide_slot", id, second, true, 0), "confirmed");

  const held = randomUUID(), token = randomUUID();
  assert.equal(await rpc(host, "sportmap_reserve_guest_seat", id, 0, held, "Khách đi xe", null), "saved");
  assert.equal(await rpc(host, "sportmap_link_guest_seat", id, 0, held, token), "saved");
  assert.equal(await rpc(guest, "sportmap_claim_guest_seat", id, token), "cycling_entry_required");
  assert.equal(await rpc(guest, "sportmap_claim_cycling_guest_seat", id, token, "road", true, paceB.id), "cycling_review_required");
  assert.equal(await rpc(guest, "sportmap_claim_cycling_guest_seat", id, token, "road", false, paceB.id), "linked");
  assert.equal(await rpc(guest, "sportmap_claim_cycling_guest_seat", id, token, "road", false, paceB.id), "linked");
  assert.equal(await count(), 0);
  const [saved] = (await db.query("select count(*)::int n from sportmap.participations where game_id=$1 and status='confirmed'", [id])).rows;
  assert.equal(saved.n, 3);

  const updated = { ...social, waypoint: { label: "Công viên sau cầu", afterStartMinutes: 40 } };
  const key = randomUUID();
  const change = (operationKey, actor = host) => rpc(actor, "sportmap_change_cycling_plan", id, 0, operationKey, "road", JSON.stringify(updated));
  assert.equal(await change(randomUUID(), outsider), "unavailable");
  assert.equal(await change(key), "rescheduled");
  assert.equal(await change(key), "rescheduled");
  assert.equal(await change(randomUUID()), "stale");
  assert.equal(await entry(first, 0, "hybrid", true, "waypoint", paceA.id, "reconfirm"), "stale");
  assert.equal(await rpc(first, "sportmap_reconfirm_slot", id, 1), "cycling_entry_required");
  assert.equal(await entry(first, 1, "hybrid", true, "waypoint", paceA.id, "reconfirm"), "cycling_host_pending");
  const [hostReview] = await rpc(host, "sportmap_host_cycling_entries");
  assert.equal(hostReview.review, "requested");
  assert.equal(await entry(first, 1, "hybrid", true, "waypoint", paceA.id, "reconfirm"), "cycling_host_pending");
  assert.equal((await rpc(host, "sportmap_host_cycling_entries"))[0].reviewToken, hostReview.reviewToken);
  assert.equal(await rpc(first, "sportmap_reconfirm_slot", id, 1), "cycling_review_required");
  assert.equal(await rpc(first, "sportmap_review_cycling_reconfirmation", id, 1, first, hostReview.reviewToken, true), "unavailable");
  assert.equal(await rpc(host, "sportmap_review_cycling_reconfirmation", id, 1, first, randomUUID(), true), "stale");
  assert.equal(await rpc(host, "sportmap_review_cycling_reconfirmation", id, 1, first, hostReview.reviewToken, false), "cycling_review_declined");
  assert.equal(await entry(first, 1, "hybrid", true, "waypoint", paceA.id, "reconfirm"), "cycling_review_required");
  assert.equal(await entry(first, 1, "road", false, "waypoint", paceA.id, "reconfirm"), "cycling_host_pending");
  const [renewed] = await rpc(host, "sportmap_host_cycling_entries");
  assert.notEqual(renewed.reviewToken, hostReview.reviewToken);
  assert.equal(await rpc(host, "sportmap_review_cycling_reconfirmation", id, 1, first, hostReview.reviewToken, true), "stale");
  assert.equal(await rpc(host, "sportmap_review_cycling_reconfirmation", id, 1, first, renewed.reviewToken, true), "confirmed");
  assert.equal(await rpc(host, "sportmap_review_cycling_reconfirmation", id, 1, first, renewed.reviewToken, true), "confirmed");
  assert.equal(await entry(second, 1, "road", false, "start", paceB.id, "reconfirm"), "confirmed");
  assert.equal(await count(), 0);
  const [prior] = (await db.query("select brief from sportmap.game_schedule_history where game_id=$1 and revision=0", [id])).rows;
  assert.equal(prior.brief.cycling.waypoint.label, "Cổng công viên");
  const [notified] = (await db.query("select count(*)::int n from sportmap.game_inbox i join sportmap.game_events e on e.id=i.event_id "
    + "where i.recipient_id=$1 and e.game_id=$2 and e.kind='GameRescheduled'", [first, id])).rows;
  assert.equal(notified.n, 1);
  const [reviewNotices] = (await db.query("select count(*) filter(where kind='cycling_review_requested')::int requests,"
    + "count(*) filter(where kind='cycling_review_decided')::int decisions from sportmap.user_notifications")).rows;
  assert.deepEqual(reviewNotices, { requests: 1, decisions: 2 });
  assert.equal(await rpc(outsider, "sportmap_cancel_game", id, "venue"), "forbidden");
  assert.equal(await rpc(host, "sportmap_cancel_game", id, "venue"), "cancelled");
  const [cancelNotice] = (await db.query("select count(*)::int n from sportmap.game_inbox i join sportmap.game_events e on e.id=i.event_id "
    + "where i.recipient_id=$1 and e.game_id=$2 and e.kind='GameCancelled'", [first, id])).rows;
  assert.equal(cancelNotice.n, 1);
  assert.equal(await entry(second, 0, "mtb", false, "start", null, "request", mtbId), "pending");
  assert.equal(await rpc(host, "sportmap_decide_slot", mtbId, second, true, 0), "confirmed");
  await db.query("update sportmap.games set starts_at=now()-interval '2 minutes' where id=$1", [mtbId]);
  assert.equal(await rpc(outsider, "sportmap_report_activity_departure", mtbId, 0), "unavailable");
  assert.equal(await rpc(second, "sportmap_report_activity_departure", mtbId, 0), "saved");
  assert.equal((await rpc(host, "sportmap_activity_departures", mtbId)).reports.length, 1);
  assert.equal((await db.query("select count(*)::int n from sportmap.attendance where game_id=$1", [mtbId])).rows[0].n, 0);
});
