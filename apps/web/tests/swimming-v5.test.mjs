import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PgDialect } from "drizzle-orm/pg-core";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { briefSchema } from "../src/modules/games/session-brief.ts";
import { discoverGamesQuery } from "../src/modules/map/discovery-query.ts";
import { searchMatchKind, searchCriteriaSchema } from "../src/modules/games/search-criteria.ts";
import { emptyAssessment } from "../src/modules/games/sport-domain.ts";
import { swimmingAssessment, swimmingPoolFromForm, swimmingPoolPlan } from "../src/modules/games/swimming/plan.ts";
import { swimPaceText } from "../src/modules/games/swimming/summary.ts";

const gentle = { id: randomUUID(), label: "Nhịp đều", pace: { fast: 120, slow: 150 }, quota: 1 };
const fast = { id: randomUUID(), label: "Nhịp nhanh", pace: { fast: 60, slow: 90 }, quota: 2 };
const social = { version: 1, mode: "pool", program: "buddy", length: 25, poolHours: "Ca công cộng 18–19 giờ", environment: "indoor",
  access: { kind: "public-shared" }, target: { kind: "duration", minutes: 45 }, pace: { fast: 130, slow: 150 },
  minimumContinuousMeters: null, sets: "", rest: "", ticket: "buy-at-pool", monthlyFee: { kind: "none" }, groups: [] };
const coached = { ...social, program: "technique", target: { kind: "distance", meters: 1200 }, pace: null, sets: "Bốn lượt tập thở" };
const lane = { ...social, program: "lane", length: 50, pace: null, access: { kind: "host-reserved", lanes: ["Làn 3", "Làn 4"] },
  target: { kind: "distance", meters: 1500 }, minimumContinuousMeters: 200, sets: "Khởi động, sau đó 5 lượt bơi sải",
  rest: "Nghỉ 30 giây", ticket: "included", monthlyFee: { kind: "amount", minor: 25000 }, groups: [gentle, fast] };

test("SW02/SW04: pool forms use metres, seconds per 100m, explicit reservation and a separate monthly pass rate", () => {
  const form = new FormData();
  const fields = { pool_program: "buddy", pool_length_kind: "25", pool_environment: "outdoor", pool_access: "host-reserved",
    pool_reserved_lanes: "Làn A, Làn B", pool_target: "duration", pool_minutes: "45", pool_pace_fast: "0:45", pool_pace_slow: "1:10",
    pool_ticket: "buy-at-pool", pool_pass_fee: "amount", pool_pass_amount: "25000" };
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  assert.equal(swimmingPoolFromForm(form).success, false);
  form.set("pool_reservation_confirmed", "on");
  assert.equal(swimmingPoolFromForm(form).success, true);
  const plan = swimmingPoolFromForm(form).data;
  assert.equal(swimPaceText(plan.pace), "0:45–1:10/100m");
  assert.deepEqual(plan.monthlyFee, { kind: "amount", minor: 25000 });
  assert.deepEqual(plan.target, { kind: "duration", minutes: 45 });
  form.set("pool_length_kind", "other");
  assert.equal(swimmingPoolFromForm(form).success, false);
  form.set("pool_length", "33");
  assert.equal(swimmingPoolFromForm(form).data.length, 33);
  assert.equal(briefSchema("swimming").safeParse({ swimming: plan, booking: "host-confirmed" }).success, false);
});

test("SW01–SW06: legacy upgrade, public pool evidence, admission and guest transfer, revisions, and information-only posts", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db, { through: "20261119003600_v5_cycling_route_changes.sql" });
  await db.exec("update sportmap.countries set session_locations_enabled=true,core_features_enabled=true,game_inbox_enabled=true,waitlist_enabled=true where code='VN'; "
    + "update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true");
  const [host, first, second, guest, outsider] = Array.from({ length: 5 }, () => randomUUID());
  for (const id of [host, first, second, guest, outsider]) await db.query("insert into auth.users(id) values($1)", [id]);
  const [pool] = (await db.query("select v.id,v.city_id from sportmap.venues v join sportmap.venue_sports s on s.venue_id=v.id "
    + "where s.sport_id='swimming' and v.is_public order by v.id limit 1")).rows;
  const legacy = { ...emptyAssessment("swimming"), metrics: { swimPaceMin: 130, swimPaceMax: 150 }, context: { environment: "pool" } };
  const oldWater = { ...legacy, context: { environment: "open-water" } };
  const oldBrief = { duration: 45 };
  for (const [id, assessment] of [["qa-swim-legacy", legacy], ["qa-water-legacy", oldWater]]) {
    await db.query("insert into sportmap.games(id,sport_id,venue_id,host_user_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,sport_domain,brief) "
      + "values($1,'swimming',$2,$3,'Bơi mẫu cũ','Legacy Swim QA',now()+interval '1 day',2,'all',0,'open',$4,$5)",
      [id, pool.id, host, JSON.stringify(assessment), JSON.stringify(oldBrief)]);
  }
  for (const name of ["20261119003700_v5_swimming_pool_plans.sql", "20261119003800_v5_swimming_pool_admission.sql",
    "20261119003900_v5_swimming_pool_revisions.sql", "20261119004000_v5_swimming_information_intents.sql"]) {
    await db.exec(await readFile(new URL("../../../supabase/migrations/" + name, import.meta.url), "utf8"));
  }
  assert.deepEqual((await db.query("select brief,sport_domain from sportmap.games where id='qa-swim-legacy'")).rows[0],
    { brief: oldBrief, sport_domain: legacy });
  assert.deepEqual((await db.query("select sport_domain from sportmap.games where id='qa-water-legacy'")).rows[0].sport_domain, oldWater);

  const as = (role, actor, sql, args = []) => db.transaction(async tx => {
    await tx.exec("set local role " + role);
    if (actor) await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query(sql, args)).rows;
  });
  const rpc = async (actor, name, ...args) =>
    (await as("authenticated", actor, "select public." + name + "(" + args.map((_, i) => "$" + (i + 1)).join(",") + ") value", args))[0].value;

  for (const [plan, expected] of [[social, true], [coached, true], [lane, true],
    [{ ...lane, mode: "open-water" }, false], [{ ...lane, access: { kind: "host-reserved", lanes: [] } }, false],
    [{ ...lane, access: { kind: "host-reserved", lanes: ["Làn A", "làn a"] } }, false], [{ ...lane, minimumContinuousMeters: 0 }, false],
    [{ ...lane, monthlyFee: { kind: "amount", minor: 0 } }, false], [{ ...lane, groups: [] }, false], [{ ...coached, sets: "" }, false],
    [{ ...lane, groups: [gentle, { ...fast, pace: { fast: 130, slow: 90 } }] }, false]]) {
    assert.equal(swimmingPoolPlan.safeParse(plan).success, expected, JSON.stringify(plan));
    assert.equal((await db.query("select sportmap.valid_swimming_pool_plan($1) value", [JSON.stringify(plan)])).rows[0].value,
      expected, JSON.stringify(plan));
  }
  assert.equal(await rpc(first, "sportmap_request_slot", "qa-water-legacy", 0), "unavailable");
  const [time] = (await db.query("select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') starts,"
    + "to_char((now()+interval '2 days') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') moved")).rows;
  const location = { kind: "catalog", venueId: pool.id };
  const create = async ({ plan, assessment, preset = plan.program, place = location, id = randomUUID() }) => [
    await rpc(host, "sportmap_create_preset_session", id, "VN", "swimming", JSON.stringify(place), time.starts, 4, "all", "{}", "",
      JSON.stringify({ swimming: plan, cost: "estimate", amount: 40000, unit: "person" }), null,
      JSON.stringify(assessment ?? swimmingAssessment(plan, "freestyle")), null, null,
      JSON.stringify({ participantLimit: 4, simultaneous: 4, hostPlays: false }), "[]", preset, 1, "Bơi theo nhịp QA " + preset),
    "game-" + id,
  ];
  const [saved, id] = await create({ plan: lane });
  const [buddy, buddyId] = await create({ plan: social });
  assert.deepEqual([saved, buddy], ["created", "created"]);
  assert.equal((await create({ plan: social, assessment: oldWater }))[0], "invalid_swimming");
  assert.equal((await create({ plan: { ...lane, mode: "open-water" } }))[0], "invalid_brief");
  const depth = async target => (await as("sportmap_discovery_reader", null, "select sportmap.verified_pool_depth($1) value", [target]))[0].value;
  assert.equal(await depth(id), null);
  await db.query("insert into sportmap.pool_depth_evidence values($1,50,140,180,'https://example.test/pool-board',now())", [pool.id]);
  const verified = await depth(id);
  assert.equal(verified.minimumCm, 140);
  assert.equal(verified.maximumCm, 180);
  assert.equal(await depth(buddyId), null);
  await assert.rejects(as("authenticated", outsider, "select * from sportmap.pool_depth_evidence"), /permission denied/);

  const area = { mode: "bounds", bounds: { west: 101.8, south: 7.8, east: 116, north: 23.5 } };
  const query = async criteria => {
    const statement = new PgDialect().sqlToQuery(discoverGamesQuery("VN", { area, sportId: "swimming", query: "boi theo nhip qa", criteria },
      new Date(), undefined, true, true));
    return (await as("sportmap_discovery_reader", null, statement.sql, statement.params)).map(row => row.game);
  };
  const all = await query(undefined);
  const filter = { version: 2, sportId: "swimming", metrics: { distanceM: 1600, swimPaceMin: 125, swimPaceMax: 140 } };
  assert.equal(searchCriteriaSchema.safeParse(filter).success, true);
  assert.equal(searchCriteriaSchema.safeParse({ ...filter, metrics: { paceMin: 125 } }).success, false);
  assert.deepEqual((await query(filter)).map(row => row.id), [id]);
  assert.deepEqual(all.filter(candidate => searchMatchKind(candidate, filter)).map(row => row.id), [id]);
  assert.deepEqual(await query({ ...filter, metrics: { swimPaceMin: 95, swimPaceMax: 115 } }), []);

  const entry = (actor, revision, amount, group, op = "request") => rpc(actor, "sportmap_set_pool_entry", id, revision, amount, group, op);
  assert.equal(await rpc(first, "sportmap_request_slot", id, 0), "swimming_minimum_required");
  assert.equal(await rpc(first, "sportmap_set_activity_group", id, 0, gentle.id, "request"), "swimming_minimum_required");
  assert.equal(await entry(first, 0, 150, gentle.id), "swimming_minimum_required");
  assert.equal(await entry(first, 0, 200, gentle.id), "pending");
  assert.equal(await entry(first, 0, 200, gentle.id), "pending");
  assert.equal(await rpc(host, "sportmap_decide_slot", id, first, true, 0), "confirmed");
  assert.equal(await entry(second, 0, 200, gentle.id), "activity_group_full");
  await assert.rejects(as("authenticated", host, "select * from sportmap.pool_admission_agreements"), /permission denied/);
  const token = randomUUID(), hold = randomUUID();
  assert.equal(await rpc(host, "sportmap_reserve_guest_seat", id, 0, hold, "Khách QA", null), "saved");
  assert.equal(await rpc(host, "sportmap_link_guest_seat", id, 0, hold, token), "saved");
  assert.equal(await rpc(guest, "sportmap_claim_guest_seat", id, token), "swimming_minimum_required");
  assert.equal(await rpc(guest, "sportmap_claim_pool_guest_seat", id, token, 200, fast.id), "linked");
  assert.equal(await rpc(guest, "sportmap_claim_pool_guest_seat", id, token, 200, fast.id), "linked");
  assert.equal((await db.query("select open_slots from sportmap.games where id=$1", [id])).rows[0].open_slots, 2);

  const removeLane = { ...lane, access: { kind: "public-shared" }, minimumContinuousMeters: 300 };
  const receipt = randomUUID();
  const change = (actor, key) => rpc(actor, "sportmap_change_swimming_pool_plan", id, 0, key, "freestyle", JSON.stringify(removeLane));
  assert.equal(await change(outsider, randomUUID()), "unavailable");
  assert.equal(await change(host, receipt), "rescheduled");
  assert.equal(await change(host, receipt), "rescheduled");
  assert.equal(await change(host, randomUUID()), "stale");
  assert.equal(await rpc(first, "sportmap_reconfirm_slot", id, 1), "swimming_minimum_required");
  assert.equal(await entry(first, 1, 200, gentle.id, "reconfirm"), "swimming_minimum_required");
  assert.equal(await entry(first, 1, 300, gentle.id, "reconfirm"), "confirmed");
  assert.equal(await entry(guest, 1, 300, fast.id, "reconfirm"), "confirmed");
  const [previous] = (await db.query("select brief from sportmap.game_schedule_history where game_id=$1 and revision=0", [id])).rows;
  assert.deepEqual(previous.brief.swimming.access, lane.access);

  const [fresh, moved] = await create({ plan: lane });
  assert.equal(fresh, "created");
  const move = await rpc(host, "sportmap_reschedule_session", randomUUID(), moved, 0, null, time.moved,
    JSON.stringify(swimmingAssessment(lane, "freestyle")));
  assert.equal(move, "rescheduled");
  const [newTerms] = (await db.query("select sport_domain,brief from sportmap.games where id=$1", [moved])).rows;
  assert.deepEqual(newTerms.brief.swimming.access, { kind: "unknown" });
  assert.equal(newTerms.sport_domain.context.environment, "pool");
  const [moveHistory] = (await db.query("select brief from sportmap.game_schedule_history where game_id=$1 and revision=0", [moved])).rows;
  assert.equal(moveHistory.brief.swimming.access.kind, "host-reserved");

  const city = pool.city_id;
  const learn = randomUUID(), water = randomUUID();
  assert.equal(await rpc(host, "sportmap_create_play_intent_v2", learn, "tennis", city, "Tìm nguồn dạy bơi", "weekend", "learn-swimming"), "invalid");
  assert.equal(await rpc(host, "sportmap_create_play_intent_v2", learn, "swimming", city, "Tìm nguồn dạy bơi", "weekend", "learn-swimming"), "saved");
  assert.equal(await rpc(host, "sportmap_create_play_intent_v2", water, "swimming", city, "Tìm hiểu quy trình của đơn vị tổ chức", "flexible", "open-water-info"), "saved");
  assert.equal(await rpc(host, "sportmap_create_play_intent_v2", water, "swimming", city, "Tìm hiểu quy trình của đơn vị tổ chức", "flexible", "open-water-info"), "saved");
  assert.equal(await rpc(host, "sportmap_intent_draft", water), null);
  assert.equal(await rpc(host, "sportmap_convert_play_intent", water, id), "unavailable");
  assert.equal(await rpc(host, "sportmap_convert_play_intent", learn, id), "unavailable");
  assert.equal(await rpc(first, "sportmap_set_intent_interest", water, true), "saved");
  const list = await rpc(first, "sportmap_play_intents_page_v3", "VN", city, "swimming", false, null, "open-water-info", null, null);
  assert.deepEqual(list.intents.map(item => [item.id, item.purpose, item.game_id, item.interested]), [[water, "open-water-info", null, true]]);
  const [publicState] = (await db.query("select count(*)::int n from sportmap.games where sport_id='swimming' and sport_domain#>>'{context,environment}'='open-water'")).rows;
  assert.equal(publicState.n, 1); // only the preserved V4 fixture
});
