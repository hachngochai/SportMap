import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { groupPublication } from "../src/modules/groups/publication.ts";
import { swimmingAssessment } from "../src/modules/games/swimming/plan.ts";
import { signInDestination } from "../src/modules/auth/destination.ts";
import { runningAssessment } from "../src/modules/games/running/plan.ts";
import { meetingGroupPath } from "../src/modules/groups/meeting-group.ts";

test("G01: sign-in preserves one canonical group publication destination", () => {
  const path = "/games/new?occurrence=" + randomUUID();
  assert.equal(signInDestination(path), path);
  for (const invalid of [path + "&from_intent=" + randomUUID(), path + "&venue=sample-tennis",
    path + "&occurrence=" + randomUUID(), path + "#private", "/games/new?occurrence=https://outside.test"]) {
    assert.equal(signInDestination(invalid), "/my-games");
  }
  const outdoor = meetingGroupPath({ sport: "running", from_intent: randomUUID() });
  assert.equal(signInDestination(outdoor), outdoor);
  for (const invalid of [outdoor + "&sport=cycling", outdoor + "&venue=other", outdoor + "#private",
    "/groups/new-meeting?sport=football"]) assert.equal(signInDestination(invalid), "/my-games");
});

test("SW05/G12: opening a group pool session holds the existing seat without accepting the ability declaration", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  await db.exec("update sportmap.countries set core_features_enabled=true,sport_groups_enabled=true,session_locations_enabled=true where code='VN';"
    + "update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true");
  const [host, member, visitor] = Array.from({ length: 3 }, () => randomUUID());
  await db.query("insert into auth.users(id) values($1),($2),($3)", [host, member, visitor]);
  const rpc = (actor, name, ...values) => db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query("select public." + name + "(" + values.map((_, i) => "$" + (i + 1)).join(",") + ") as value", values)).rows[0].value;
  });
  const [{ id: pool }] = (await db.query(`
    select v.id from sportmap.venues v join sportmap.venue_sports s on s.venue_id=v.id
    where s.sport_id='swimming' and v.is_public order by v.id limit 1
  `)).rows;
  const group = randomUUID();
  assert.equal(await rpc(host, "sportmap_create_sport_group", "VN", group, "regular", "Nhóm bơi theo làn QA", pool, "swimming", 5, "19:00", 4, null), "saved");
  const [created] = await rpc(host, "sportmap_my_sport_groups", "VN");
  assert.equal(await rpc(member, "sportmap_request_group_membership", "VN", created.joinCode, "Người bơi QA"), "saved");
  const [withMember] = await rpc(host, "sportmap_my_sport_groups", "VN");
  assert.equal(await rpc(host, "sportmap_manage_sport_group", "VN", group, "approve", withMember.members[0].id), "saved");
  assert.equal(await rpc(host, "sportmap_manage_sport_group", "VN", group, "generate", null), "saved");
  const [withDates] = await rpc(host, "sportmap_my_sport_groups", "VN");
  const [date] = withDates.occurrences;
  assert.equal(await rpc(member, "sportmap_rsvp_group_occurrence", "VN", date.id, date.editVersion, null, true), "saved");
  const preview = groupPublication.parse(await rpc(host, "sportmap_group_publication", "VN", date.id));
  const practice = { id: randomUUID(), label: "Tập đều", pace: { fast: 90, slow: 140 }, quota: 1 };
  const standard = { id: randomUUID(), label: "Nhịp nhanh", pace: { fast: 60, slow: 80 }, quota: 2 };
  const swim = { version: 1, mode: "pool", program: "lane", length: 50, poolHours: "Ca 19 giờ", environment: "indoor",
    access: { kind: "host-reserved", lanes: ["Làn 3"] }, target: { kind: "distance", meters: 1200 }, pace: null,
    minimumContinuousMeters: 200, sets: "Bốn lượt bơi sải", rest: "Nghỉ 30 giây", ticket: "included",
    monthlyFee: { kind: "none" }, groups: [practice, standard] };
  const request = randomUUID();
  const values = [request, "VN", date.id, preview.version, null, false, "swimming",
    JSON.stringify({ kind: "catalog", venueId: pool }), preview.startsAt, 4, "all", "{}", "",
    JSON.stringify({ swimming: swim }), null, JSON.stringify(swimmingAssessment(swim, "freestyle")), null, null,
    '{"participantLimit":4,"simultaneous":3,"hostPlays":false}', "[]", "lane", 1, "Làn bơi của nhóm QA"];
  assert.equal(await rpc(host, "sportmap_publish_group_occurrence", "VN", date.id), "unavailable");
  assert.equal(await rpc(host, "sportmap_publish_group_session", ...values.with(13, "{}")), "invalid_preset");
  assert.equal(await rpc(host, "sportmap_publish_group_session", ...values), "created");
  const game = "game-" + request;
  assert.equal(await rpc(member, "sportmap_set_group_rsvp_v2", "VN", date.id, true, 0), "unavailable");
  assert.equal(await rpc(member, "sportmap_reconfirm_slot", game, 0), "swimming_minimum_required");
  assert.deepEqual(await rpc(member, "sportmap_activity_group_status", game), {
    status: "needs_reconfirmation", selected: null, groups: [{ id: practice.id, available: true }, { id: standard.id, available: true }],
  });
  assert.equal(await rpc(member, "sportmap_set_pool_entry", game, 0, 200, practice.id, "reconfirm"), "confirmed");
  const [holds] = (await db.query("select open_slots from sportmap.games where id=$1", [game])).rows;
  assert.equal(holds.open_slots, 3);
  assert.equal(await rpc(visitor, "sportmap_set_pool_entry", game, 0, 200, standard.id, "request"), "pending");
  assert.equal(await rpc(host, "sportmap_decide_slot", game, visitor, true, 0), "confirmed");
  const [ending] = (await db.query("select open_slots from sportmap.games where id=$1", [game])).rows;
  assert.equal(ending.open_slots, 2);
  assert.deepEqual(await rpc(host, "sportmap_game_group_schedule", game), { edit: { group, occurrence: date.id } });
  assert.equal(await rpc(member, "sportmap_game_group_schedule", game), null);
  const [time] = (await db.query(`select to_char((starts_at+interval '1 hour') at time zone 'Asia/Ho_Chi_Minh',
    'YYYY-MM-DD"T"HH24:MI') as local from sportmap.games where id=$1`, [game])).rows;
  await assert.rejects(rpc(host, "sportmap_reschedule_session", randomUUID(), game, 0, null, time.local,
    JSON.stringify(swimmingAssessment(swim, "freestyle"))), /group_occurrence_time_uses_calendar/);
  assert.equal(await rpc(host, "sportmap_change_group_occurrence", "VN", group, date.id, date.editVersion + 1, 0,
    randomUUID(), time.local, "Lịch hồ bơi thay đổi"), "rescheduled");
  const [changed] = (await db.query(`select o.starts_at=g.starts_at as same_time,g.schedule_revision,
    g.brief#>>'{swimming,access,kind}' as access,
    (select count(*)::int from sportmap.participations p where p.game_id=g.id and p.status='needs_reconfirmation') as held
    from sportmap.games g join sportmap.sport_group_occurrences o on o.game_id=g.id where g.id=$1`, [game])).rows;
  assert.deepEqual(changed, { same_time: true, schedule_revision: 1, access: "unknown", held: 2 });
  const [history] = (await db.query(`select brief#>>'{swimming,access,kind}' as access
    from sportmap.game_schedule_history where game_id=$1 and revision=0`, [game])).rows;
  assert.equal(history.access, "host-reserved");
  const calendars = () => rpc(host, "sportmap_group_calendar", "VN", group);
  const initial = await calendars();
  const privateDate = initial.events.find(event => event.id !== date.id && !event.cancelled);
  assert.ok(privateDate);
  const saveSeries = (version, days) => rpc(host, "sportmap_save_group_series", "VN", group, version, randomUUID(),
    initial.today, days, "19:00", null);
  assert.equal(await saveSeries(initial.version, [2]), "saved");
  const removed = (await calendars()).events.find(event => event.id === privateDate.id);
  assert.equal(removed.cancelled, true);
  assert.equal(removed.explicit, false);
  assert.equal(await saveSeries(initial.version + 1, [5]), "saved");
  const restored = (await calendars()).events.find(event => event.id === privateDate.id);
  assert.equal(restored.cancelled, false);
  assert.ok(restored.version > privateDate.version);
  assert.equal((await calendars()).events.find(event => event.id === date.id).localTime, time.local.slice(-5));
});

test("G03/G12: a recurring outdoor group uses one private anchor and snapshots a public occurrence", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db, { through: "20261119005100" });
  await db.exec("update sportmap.countries set core_features_enabled=true,sport_groups_enabled=true,session_locations_enabled=true where code='VN';"
    + "update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true");
  const [host, member, outside] = Array.from({ length: 3 }, () => randomUUID());
  await db.query("insert into auth.users(id) values($1),($2),($3)", [host, member, outside]);
  const rpc = (actor, name, ...values) => db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query("select public." + name + "(" + values.map((_, i) => "$" + (i + 1)).join(",") + ") as value", values)).rows[0].value;
  });
  const legacyGroup = randomUUID();
  assert.equal(await rpc(host, "sportmap_create_sport_group", "VN", legacyGroup, "regular", "Nhóm catalog QA",
    "sample-binh-thanh", "football", 5, "19:00", 4, null), "saved");
  const migration = new URL("../../../supabase/migrations/20261119005100_v5_group_meeting_points.sql", import.meta.url);
  await db.exec(await readFile(migration, "utf8"));
  assert.ok((await rpc(host, "sportmap_my_sport_groups", "VN")).some(group => group.id === legacyGroup));
  await db.query("insert into sportmap.administrators(user_id) values($1)", [outside]);
  const catalogCount = async () => (await rpc(outside, "sportmap_admin_overview_v2", 30)).venues;
  const catalogBefore = await catalogCount();

  const [region] = (await db.query(`select c.id,extensions.st_x(c.center) as lng,extensions.st_y(c.center) as lat,
    extract(isodow from ((now() at time zone c.time_zone)::date+1))::int as weekday
    from sportmap.cities c where c.id='can-tho' and not exists(select from sportmap.venues v
      join sportmap.venue_sports s on s.venue_id=v.id and s.sport_id='running' where v.city_id=c.id and v.is_public)`)).rows;
  assert.ok(region, "The fixture must have a city with no catalog running location");
  const location = { kind: "meeting", cityId: region.id, name: "Cổng công viên QA", address: "Vỉa hè công cộng phía Tây",
    point: { lng: region.lng, lat: region.lat }, publicAcknowledged: true };
  const group = randomUUID();
  const create = (actor, key, where, sport = "running") => rpc(actor, "sportmap_create_meeting_group", "VN", key,
    "Nhóm chạy công viên QA", JSON.stringify(where), sport, region.weekday, "18:00", 4, null);
  assert.equal(await create(host, group, { ...location, publicAcknowledged: false }), "invalid");
  assert.equal(await create(host, group, { ...location, point: { lng: 1, lat: 1 } }), "invalid");
  assert.equal(await create(host, group, location, "tennis"), "invalid");
  assert.equal(await create(host, group, location), "saved");
  assert.equal(await create(host, group, location), "saved");
  assert.equal(await create(outside, group, location), "unavailable");
  const locationId = "group-place-" + group;
  assert.equal(await rpc(host, "sportmap_create_sport_group", "VN", randomUUID(), "regular", "Nhóm khác QA",
    locationId, "running", 5, "19:00", 4, null), "invalid");
  const publicPlaces = await db.transaction(async tx => {
    await tx.exec("set local role sportmap_discovery_reader");
    return (await tx.query("select id from sportmap.discovery_game_locations where id=$1", [locationId])).rows;
  });
  assert.deepEqual(publicPlaces, []);
  assert.equal((await db.query("select count(*)::int n from sportmap.venue_sports where venue_id=$1", [locationId])).rows[0].n, 0);
  const ownerGroup = async () => (await rpc(host, "sportmap_my_sport_groups", "VN")).find(item => item.id === group);
  assert.equal(await rpc(member, "sportmap_request_group_membership", "VN", (await ownerGroup()).joinCode, "Người chạy QA"), "saved");
  assert.equal((await rpc(member, "sportmap_my_sport_groups", "VN"))[0].venue, null);
  assert.equal(await rpc(host, "sportmap_manage_sport_group", "VN", group, "approve", (await ownerGroup()).members[0].id), "saved");
  assert.equal(await rpc(host, "sportmap_manage_sport_group", "VN", group, "generate", null), "saved");
  const [event] = (await ownerGroup()).occurrences;
  assert.ok(event);
  assert.equal(await rpc(member, "sportmap_rsvp_group_occurrence", "VN", event.id, event.editVersion, null, true), "saved");
  assert.equal(await rpc(member, "sportmap_group_publication", "VN", event.id), null);
  const preview = groupPublication.parse(await rpc(host, "sportmap_group_publication", "VN", event.id));
  assert.deepEqual(preview.location, location);
  assert.equal(preview.reserved, 1);
  const run = { version: 1, program: "easy", goal: { kind: "duration", minutes: 40 }, pace: null, workout: null,
    route: { shape: "loop", gatherBefore: 10, landmark: "", finish: "", turnaround: "", link: null, regroup: "own-pace",
      regroupAt: "", leader: "", sweep: "", returnEarly: "" },
    runWalk: true, welcome: true, surface: "paved", elevation: null, water: "", parking: "", gear: "" };
  const requested = randomUUID();
  const publish = [requested, "VN", event.id, preview.version, null, false, "running", JSON.stringify(preview.location), preview.startsAt,
    4, "all", "{}", "", JSON.stringify({ running: run }), null, JSON.stringify(runningAssessment(run, "road")), null, null,
    '{"participantLimit":4,"simultaneous":4,"hostPlays":false}', "[]", "easy", 1, "Chạy nhẹ công viên QA"];
  assert.equal(await rpc(host, "sportmap_publish_group_session", ...publish.with(7, JSON.stringify({ ...location, name: "Điểm hẹn khác QA" }))),
    "stale_group_occurrence");
  assert.equal(await rpc(host, "sportmap_publish_group_session", ...publish), "created");
  assert.equal(await rpc(host, "sportmap_publish_group_session", ...publish), "created");
  const game = "game-" + requested;
  const [snapshot] = (await db.query(`select v.id,v.session_kind,v.session_game_id,v.session_group_id,g.open_slots
    from sportmap.games g join sportmap.venues v on v.id=g.venue_id where g.id=$1`, [game])).rows;
  assert.notEqual(snapshot.id, locationId);
  assert.deepEqual(snapshot, { id: snapshot.id, session_kind: "meeting", session_game_id: game, session_group_id: null, open_slots: 3 });
  assert.equal(await catalogCount(), catalogBefore);
  assert.deepEqual((await rpc(outside, "sportmap_admin_records_v2", "venues", location.name, 1, "all", "default")).rows, []);
  const [future] = (await db.query(`select to_char((starts_at+interval '40 minutes') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') local
    from sportmap.games where id=$1`, [game])).rows;
  assert.equal(await rpc(host, "sportmap_change_group_occurrence", "VN", group, event.id, event.editVersion + 1, 0,
    randomUUID(), future.local, "Nhóm chuyển giờ chạy"), "rescheduled");
  assert.equal((await db.query("select venue_id from sportmap.games where id=$1", [game])).rows[0].venue_id, snapshot.id);
  await db.exec("update sportmap.countries set session_locations_enabled=false where code='VN'");
  assert.deepEqual((await rpc(host, "sportmap_my_sport_groups", "VN")).map(item => item.id), [legacyGroup]);
  await db.exec("update sportmap.countries set session_locations_enabled=true where code='VN'");
  assert.equal((await ownerGroup()).venue, location.name);
  await db.query("delete from sportmap.sport_groups where id=$1", [group]);
  assert.equal((await db.query("select count(*)::int n from sportmap.venues where id=$1", [locationId])).rows[0].n, 0);
  assert.equal((await db.query("select count(*)::int n from sportmap.venues where id=$1", [snapshot.id])).rows[0].n, 1);
});
