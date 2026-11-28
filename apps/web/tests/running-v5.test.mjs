import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PgDialect } from "drizzle-orm/pg-core";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { activityDeparture } from "../src/modules/games/activity-departure.ts";
import { activityGroupStatus } from "../src/modules/games/activity-groups.ts";
import { briefSchema } from "../src/modules/games/session-brief.ts";
import { editableRunningPlan, runningAssessment, runningFromForm, runningPlan } from "../src/modules/games/running/plan.ts";
import { searchMatchKind } from "../src/modules/games/search-criteria.ts";
import { emptyAssessment, sportDomain } from "../src/modules/games/sport-domain.ts";
import { discoverGamesQuery } from "../src/modules/map/discovery-query.ts";
import { matchesEndurance } from "../src/modules/map/search.ts";

const route = { shape: "loop", gatherBefore: 10, landmark: "Cổng Tây", finish: "", turnaround: "", link: null,
  regroup: "own-pace", regroupAt: "", leader: "", sweep: "", returnEarly: "" };
const easy = { version: 1, program: "easy", route: { ...route, regroup: "wait", regroupAt: "Vòng hoa" },
  goal: { kind: "duration", minutes: 45 }, pace: { fast: 430, slow: 480 }, workout: null, runWalk: true, welcome: true,
  surface: "paved", elevation: null, water: "", parking: "", gear: "" };
const interval = { ...easy, program: "interval", pace: null, runWalk: false,
  workout: { summary: "6 đoạn nhanh, mỗi đoạn chạy 3 phút", fastPace: { fast: 260, slow: 280 }, recoveryPace: { fast: 480, slow: 540 } } };
const trail = { ...easy, program: "trail", pace: null, runWalk: false, surface: "trail",
  elevation: { meters: 600, source: "Đo từ tuyến khảo sát" },
  goal: { kind: "distance", distance: { short: 8000, long: 8500 }, expectedMinutes: 90 },
  route: { ...route, shape: "out-and-back", turnaround: "Cột mốc đỉnh", link: "https://example.test/trail",
    regroup: "no-drop", leader: "Lan", sweep: "Hà", returnEarly: "Nhắn trong chat nhóm trước khi quay lại" } };
const short = { id: randomUUID(), label: "Nhóm sáng", pace: { fast: 460, slow: 510 },
  distance: { short: 5000, long: 7000 }, minutes: null, lead: "", quota: 1 };
const long = { id: randomUUID(), label: "Nhóm dài", pace: { fast: 315, slow: 375 },
  distance: { short: 14000, long: 18000 }, minutes: 90, lead: "Minh", quota: 2 };
const grouped = { ...easy, program: "long", pace: null, runWalk: false, goal: { kind: "groups", groups: [short, long] } };

function form(fields) {
  const output = new FormData();
  for (const [key, value] of Object.entries(fields)) output.set(key, value);
  return output;
}

test("RN01/RN03/RN05: localized distance, time-only goals and independent workout splits", () => {
  const draft = { running_program: "easy", running_goal: "distance", running_distance_short: "5,125", running_expected_minutes: "42",
    running_steady_fast: "7:10", running_steady_slow: "8:00", running_surface: "paved",
    route_shape: "loop", route_gather: "10", route_regroup: "own-pace" };
  const plan = runningFromForm(form(draft));
  assert.equal(plan.success, true);
  assert.deepEqual(plan.data.goal, { kind: "distance", distance: { short: 5125, long: 5125 }, expectedMinutes: 42 });
  assert.deepEqual(plan.data.pace, easy.pace);
  assert.equal(runningFromForm(form({ ...draft, running_distance_short: "05.1234" })).success, false);
  const timeDraft = { ...draft, running_goal: "duration", running_minutes: "45" };
  assert.deepEqual(runningFromForm(form(timeDraft)).data.goal, { kind: "duration", minutes: 45 });
  assert.equal(runningFromForm(form({ ...timeDraft, running_program: "tempo", running_workout: "60 phút quanh công viên",
    running_fast_fast: "3:99", running_fast_slow: "4:05" })).success, false);
  const tempo = runningFromForm(form({ ...timeDraft, running_program: "tempo", running_workout: "30 phút quanh công viên",
    running_fast_fast: "4:05", running_fast_slow: "4:15" }));
  assert.equal(tempo.data.pace, null);
  assert.equal(tempo.data.workout.fastPace.fast, 245);
  assert.equal(briefSchema("running").safeParse({ running: easy, duration: 45 }).success, false);
  assert.equal(briefSchema("running").safeParse({ duration: 45, pace_min: 430, pace_max: 480 }).success, true);
});

test("RN01–RN06: V4 upgrade, discovery before pagination, one seat per runner, route revision and private departure", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db, { through: "20261119003000_v5_billiards_results.sql" });
  await db.exec("update sportmap.countries set session_locations_enabled=true,core_features_enabled=true,game_inbox_enabled=true,waitlist_enabled=true where code='VN'; update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true");
  const [host, first, second, guest, outsider] = Array.from({ length: 5 }, () => randomUUID());
  for (const id of [host, first, second, guest, outsider]) await db.query("insert into auth.users(id) values($1)", [id]);
  const legacy = { ...emptyAssessment("running"), metrics: { paceMin: 430, paceMax: 480 } };
  const priorBrief = { pace_min: 430, pace_max: 480, distance_km: 6 };
  const [anchor] = (await db.query("select v.id from sportmap.venues v join sportmap.venue_sports s on s.venue_id=v.id where s.sport_id='running' and v.is_public order by v.id limit 1")).rows;
  await db.query("insert into sportmap.games(id,sport_id,venue_id,host_user_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,sport_domain,brief) "
    + "values('qa-legacy-run','running',$1,$2,'Buổi chạy cũ QA','QA legacy run',now()+interval '1 day',2,'all',0,'open',$3,$4)",
    [anchor.id, host, JSON.stringify(legacy), JSON.stringify(priorBrief)]);
  for (const file of ["20261119003100_v5_running_plans.sql", "20261119003200_v5_session_activity_groups.sql",
    "20261119003300_v5_running_route_changes.sql"]) {
    await db.exec(await readFile(new URL("../../../supabase/migrations/" + file, import.meta.url), "utf8"));
  }
  assert.deepEqual((await db.query("select brief,sport_domain from sportmap.games where id='qa-legacy-run'")).rows[0],
    { brief: priorBrief, sport_domain: legacy });
  assert.deepEqual((await db.query("select definition from sportmap.sport_domain_catalog where sport_id='running' and version=1")).rows[0].definition,
    sportDomain("running"));

  const as = (role, actor, sql, args = []) => db.transaction(async tx => {
    await tx.exec("set local role " + role);
    if (actor) await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query(sql, args)).rows;
  });
  const rpc = async (actor, name, ...args) =>
    (await as("authenticated", actor, "select public." + name + "(" + args.map((_, i) => "$" + (i + 1)).join(",") + ") value", args))[0].value;

  const invalid = [
    { ...easy, pace: { fast: 500, slow: 420 } }, { ...interval, pace: easy.pace }, { ...interval, workout: null },
    { ...trail, elevation: { meters: 600, source: "" } }, { ...trail, route: { ...trail.route, leader: "" } },
    { ...trail, route: { ...trail.route, link: "https://runner:pw@example.test/route" } },
    { ...easy, route: { ...route, link: "https://example..test/run" } },
    { ...easy, route: { ...route, shape: "one-way" } },
    { ...easy, route: { ...route, landmark: "Gặp ở 0901234567" } },
    { ...grouped, goal: { kind: "groups", groups: [short, { ...long, id: short.id.toUpperCase() }] } },
    { ...grouped, goal: { kind: "groups", groups: [short, { ...long, quota: 0 }] } },
  ];
  for (const [candidate, expected] of [...[easy, interval, trail, grouped].map(plan => [plan, true]), ...invalid.map(plan => [plan, false])]) {
    assert.equal(runningPlan.safeParse(candidate).success, expected, JSON.stringify(candidate));
    assert.equal((await db.query("select sportmap.valid_running_plan($1) valid", [JSON.stringify(candidate)])).rows[0].valid,
      expected, JSON.stringify(candidate));
  }
  const [times] = (await db.query("select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') starts, "
    + "to_char((now()+interval '1 day 1 hour') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') later")).rows;
  const location = { kind: "meeting", cityId: "can-tho", name: "Công viên Pace QA", address: "Cổng công cộng B",
    point: { lng: 105.783, lat: 10.034 }, publicAcknowledged: true };
  const create = async ({ plan, preset = plan.program, format = "road", when = times.starts, capacity = 5, id = randomUUID(), assessment }) => [
    await rpc(host, "sportmap_create_preset_session", id, "VN", "running", JSON.stringify(location), when, capacity,
      "all", "{}", "", JSON.stringify({ running: plan }), null, JSON.stringify(assessment ?? runningAssessment(plan, format)),
      null, null, JSON.stringify({ participantLimit: capacity, simultaneous: capacity, hostPlays: false }), "[]", preset, 1, "Pace QA " + preset),
    "game-" + id,
  ];
  const [a, easyId] = await create({ plan: easy });
  const [b, groupId] = await create({ plan: grouped, when: times.later });
  const [c, workoutId] = await create({ plan: interval, preset: "workout", format: "track" });
  const [d, trailId] = await create({ plan: trail, format: "trail" });
  assert.deepEqual([a, b, c, d], Array(4).fill("created"));
  assert.equal((await create({ plan: easy, preset: "long" }))[0], "invalid_preset");
  assert.equal((await create({ plan: easy, assessment: { ...runningAssessment(easy, "road"), metrics: legacy.metrics } }))[0], "invalid_running");

  const area = { mode: "radius", center: location.point, radiusKm: 1 };
  const localQueries = { area, query: "cong vien pace", sportId: "running" };
  const criteria = metrics => ({ version: 2, sportId: "running", metrics });
  const discover = async filters => {
    const statement = new PgDialect().sqlToQuery(discoverGamesQuery("VN", { ...localQueries, ...filters }, new Date(), undefined, true, true));
    return as("sportmap_discovery_reader", null, statement.sql, statement.params);
  };
  const rows = await discover({});
  assert.deepEqual(new Set(rows.map(row => row.game.id)), new Set([easyId, groupId, workoutId, trailId]));
  const sameGroup = { distanceKm: 7, paceMin: 460, paceMax: 485 };
  for (const metrics of [sameGroup, { ...sameGroup, paceMin: 325, paceMax: 360 }, { paceMin: 260, paceMax: 280 }]) {
    const filter = criteria(metrics);
    assert.deepEqual((await discover({ criteria: filter })).map(row => row.game.id),
      metrics === sameGroup ? [groupId] : []);
    assert.deepEqual(rows.filter(row => searchMatchKind(row.game, filter)).map(row => row.game.id), metrics === sameGroup ? [groupId] : []);
  }
  const endurance = { sport: "running", distanceKm: 7, target: 470 };
  assert.deepEqual((await discover({ endurance })).map(row => row.game.id), [groupId]);
  assert.deepEqual(rows.filter(row => matchesEndurance(row.game, endurance)).map(row => row.game.id), [groupId]);
  assert.deepEqual((await discover({ query: "buoi chay cu qa", area: { mode: "bounds", bounds: { west: 101.8, south: 7.8, east: 116, north: 23.5 } },
    criteria: criteria({ paceMin: 470, paceMax: 470, distanceKm: 7 }) })).map(row => row.game.id), ["qa-legacy-run"]);
  await db.query("insert into sportmap.games(id,sport_id,venue_id,host_user_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,sport_domain,brief) "
    + "select 'qa-other-pace-'||n,g.sport_id,$2,g.host_user_id,'Công viên Pace QA khởi động',g.title_en,g.starts_at-interval '4 hours',2,'all',0,'open',g.sport_domain,g.brief "
    + "from sportmap.games g cross join generate_series(1,52) n where g.id=$1", [workoutId, anchor.id]);
  const country = { mode: "bounds", bounds: { west: 101.8, south: 7.8, east: 116, north: 23.5 } };
  const pageOne = await discover({ area: country });
  assert.equal(pageOne.length, 51);
  assert.ok(!pageOne.some(row => row.game.id === groupId));
  assert.deepEqual((await discover({ area: country, criteria: criteria(sameGroup) })).map(row => row.game.id), [groupId]);
  await assert.rejects(db.query("update sportmap.games set sport_domain=$2 where id=$1", [groupId, JSON.stringify(legacy)]),
    /Running schedule and discovery terms must agree/);
  assert.deepEqual((await db.query("select sport_domain from sportmap.games where id=$1", [groupId])).rows[0].sport_domain,
    runningAssessment(grouped, "road"));

  const selectGroup = (actor, revision, group, operation) => rpc(actor, "sportmap_set_activity_group", groupId, revision, group, operation);
  const approve = actor => rpc(host, "sportmap_decide_slot", groupId, actor, true, 0);
  assert.equal(await rpc(first, "sportmap_request_slot_v2", groupId, 0, null), "activity_group_required");
  assert.equal(await selectGroup(first, 0, short.id, "request"), "pending");
  assert.equal(await selectGroup(first, 0, short.id, "request"), "pending");
  assert.equal(await selectGroup(second, 0, short.id, "request"), "pending");
  assert.equal(await approve(first), "confirmed");
  assert.equal(await approve(second), "activity_group_full");
  const state = activityGroupStatus.parse(await rpc(second, "sportmap_activity_group_status", groupId));
  assert.equal(state.groups.find(item => item.id === short.id).available, false);
  assert.equal(await selectGroup(second, 0, long.id, "request"), "activity_group_selected");
  assert.equal(await selectGroup(second, 0, long.id, "move"), "activity_group_saved");
  await db.query("insert into sportmap.account_restrictions(user_id,reason) values($1,'QA revoked')", [second]);
  assert.equal(await approve(second), "unavailable");
  assert.equal(await rpc(second, "sportmap_request_slot_v2", groupId, 0, null), "forbidden");
  await db.query("delete from sportmap.account_restrictions where user_id=$1", [second]);
  assert.equal(await approve(second), "confirmed");

  const hold = randomUUID(), token = randomUUID();
  assert.equal(await rpc(host, "sportmap_reserve_guest_seat", groupId, 0, hold, "Bạn dự bị", null), "saved");
  assert.equal(await rpc(host, "sportmap_link_guest_seat", groupId, 0, hold, token), "saved");
  assert.equal(await rpc(guest, "sportmap_claim_guest_seat", groupId, token), "activity_group_required");
  assert.equal(await rpc(guest, "sportmap_claim_activity_guest_seat", groupId, token, short.id), "activity_group_full");
  assert.equal(await rpc(guest, "sportmap_claim_activity_guest_seat", groupId, token, long.id), "linked");
  assert.equal(await rpc(guest, "sportmap_claim_activity_guest_seat", groupId, token, long.id), "linked");
  assert.equal(await selectGroup(first, 0, long.id, "move"), "activity_group_full");
  const [counts] = (await db.query("select open_slots,(select count(*)::int from sportmap.activity_group_selections s where s.game_id=g.id) choices "
    + "from sportmap.games g where id=$1", [groupId])).rows;
  assert.deepEqual(counts, { open_slots: 2, choices: 3 });
  await assert.rejects(as("authenticated", outsider, "select * from sportmap.activity_group_selections"), /permission denied/);
  assert.equal(await rpc(first, "sportmap_editable_running_plan", groupId), null);
  assert.equal(editableRunningPlan.parse(await rpc(host, "sportmap_editable_running_plan", groupId)).plan.program, "long");

  const plans = { ...grouped, route: { ...grouped.route, landmark: "Qua cổng có mái che" } };
  const change = (plan, key = randomUUID()) => rpc(host, "sportmap_change_running_plan", groupId, 0, key, "road", JSON.stringify(plan));
  assert.equal(await change({ ...plans, goal: { kind: "groups", groups: [short, { ...long, quota: 1 }] } }), "full");
  const key = randomUUID();
  assert.equal(await change(plans, key), "rescheduled");
  assert.equal(await change(plans, key), "rescheduled");
  assert.equal(await change(plans), "stale");
  assert.equal((await db.query("select brief from sportmap.game_schedule_history where game_id=$1 and revision=0", [groupId])).rows[0].brief.running.route.landmark,
    "Cổng Tây");
  assert.equal(await rpc(first, "sportmap_reconfirm_slot", groupId, 1), "activity_group_required");
  assert.equal(await selectGroup(first, 0, short.id, "reconfirm"), "stale");
  assert.equal(await selectGroup(first, 1, short.id, "reconfirm"), "confirmed");
  assert.equal(await selectGroup(second, 1, long.id, "reconfirm"), "confirmed");
  const [notified] = (await db.query("select count(*)::int n from sportmap.game_inbox i join sportmap.game_events e on e.id=i.event_id "
    + "where i.recipient_id=$1 and e.game_id=$2 and e.kind='GameRescheduled'", [first, groupId])).rows;
  assert.equal(notified.n, 1);

  assert.equal(await rpc(first, "sportmap_report_activity_departure", groupId, 1), "unavailable");
  await db.query("update sportmap.games set starts_at=now()-interval '1 minute' where id=$1", [groupId]);
  assert.equal(await rpc(outsider, "sportmap_activity_departures", groupId), null);
  assert.equal(await rpc(host, "sportmap_report_activity_departure", groupId, 1), "unavailable");
  assert.equal(await rpc(first, "sportmap_report_activity_departure", groupId, 0), "stale");
  assert.equal(await rpc(first, "sportmap_report_activity_departure", groupId, 1), "saved");
  assert.equal(await rpc(first, "sportmap_report_activity_departure", groupId, 1), "saved");
  const organizer = activityDeparture.parse(await rpc(host, "sportmap_activity_departures", groupId));
  assert.equal(organizer.reports.length, 1);
  assert.equal(organizer.reports[0].name, "Người tham gia");
  const participant = activityDeparture.parse(await rpc(first, "sportmap_activity_departures", groupId));
  assert.ok(participant.reported);
  assert.deepEqual(participant.reports, []);
  assert.equal((await rpc(second, "sportmap_activity_departures", groupId)).reported, null);
  const [departure] = (await db.query("select (select count(*)::int from sportmap.user_notifications where kind='activity_left_early') notices, "
    + "(select count(*)::int from sportmap.attendance where game_id=$1) attendance", [groupId])).rows;
  assert.deepEqual(departure, { notices: 1, attendance: 0 });
});
