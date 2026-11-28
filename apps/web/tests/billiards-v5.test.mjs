import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PgDialect } from "drizzle-orm/pg-core";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { billiardsPlan, editableBilliardsPlan } from "../src/modules/games/billiards/plan.ts";
import { courtRotation, suggestRound } from "../src/modules/games/court-rotation.ts";
import { presetAssessment, sessionPresets } from "../src/modules/games/session-presets.ts";
import { searchCriteriaSchema, searchMatchKind } from "../src/modules/games/search-criteria.ts";
import { emptyAssessment, sportDomain, parseAssessment } from "../src/modules/games/sport-domain.ts";
import { discoverGamesQuery } from "../src/modules/map/discovery-query.ts";

const venue = "sample-billiards";
const poolRules = {
  version: 1, discipline: "pool", program: "duel", tables: ["Bàn 2"], target: 7, breaks: "alternate",
  cue: "bring", costBasis: "table-hour", guide: false, tableNote: "",
  handicap: { unit: "racks", receiver: "opponent", amount: 2 },
};
const { breaks: _breaks, ...rulesWithoutBreaks } = poolRules;
const caromRules = {
  ...rulesWithoutBreaks, discipline: "carom", target: 25, innings: 40,
  handicap: { unit: "points", receiver: "host", amount: 3 },
};

test("BI01–BI06: distinct rank systems, typed table terms, revision consent and rotation without additional seats", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db, { through: "20261119002600_v5_team_opponent_posts.sql" });
  await db.exec(`update sportmap.countries set session_locations_enabled=true,core_features_enabled=true,game_inbox_enabled=true where code='VN';
    update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true`);
  const [host, player, outsider] = Array.from({ length: 3 }, () => randomUUID());
  for (const id of [host, player, outsider]) await db.query("insert into auth.users(id) values($1)", [id]);
  const oldPool = { ...emptyAssessment("billiards"), formatId: "pool-9", requirement: "range",
    systemId: "sportmap.pool.self", systemVersion: 1, source: "self", min: 3, max: 3 };
  await db.query(`insert into sportmap.games(id,sport_id,venue_id,host_user_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,sport_domain)
    values('qa-old-pool','billiards',$1,$2,'Pool cũ QA','Legacy pool QA',now()+interval '1 day',1,'intermediate',0,'open',$3)`,
    [venue, host, JSON.stringify(oldPool)]);
  for (const file of ["20261119002700_v5_billiards_domain.sql", "20261119002800_v5_billiards_sessions.sql",
    "20261119002900_v5_billiards_terms.sql", "20261119003000_v5_billiards_results.sql"]) {
    await db.exec(await readFile(new URL("../../../supabase/migrations/" + file, import.meta.url), "utf8"));
  }
  assert.deepEqual((await db.query("select sport_domain from sportmap.games where id='qa-old-pool'")).rows[0].sport_domain, oldPool);

  const as = (actor, sql, args = [], role = "authenticated") => db.transaction(async tx => {
    await tx.exec("set local role " + role);
    if (actor) await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query(sql, args)).rows;
  });
  const rpc = async (actor, name, ...args) =>
    (await as(actor, "select public." + name + "(" + args.map((_, i) => "$" + (i + 1)).join(",") + ") value", args))[0].value;

  const dbDomain = (await db.query("select definition from sportmap.sport_domain_catalog where sport_id='billiards' and version=1")).rows[0].definition;
  assert.deepEqual(dbDomain, sportDomain("billiards"));
  assert.ok(dbDomain.disciplines.find(item => item.id === "carom").formats.some(item => item.id === "carom-1"));
  const presets = sessionPresets("billiards", true, true);
  const initial = id => presetAssessment("billiards", presets.find(preset => preset.id === id));
  assert.equal(initial("carom-duel").disciplineId, "carom");
  const rotationPlan = { ...poolRules, program: "rotation", tables: ["P1", "P2"], target: null, handicap: null };
  const practice = { ...rotationPlan, program: "practice", tables: [""], guide: true };
  const invalid = [
    { ...poolRules, handicap: { ...poolRules.handicap, unit: "points" } },
    { ...poolRules, handicap: { ...poolRules.handicap, amount: 7 } },
    { ...caromRules, innings: 201 }, { ...poolRules, tables: ["P1", "P2"] },
    { ...rotationPlan, tables: ["P1", "p1"] }, { ...practice, guide: "true" },
  ];
  for (const candidate of [poolRules, caromRules, rotationPlan, practice, ...invalid]) {
    const [row] = (await db.query("select sportmap.valid_billiards_plan($1) valid", [JSON.stringify(candidate)])).rows;
    assert.equal(row.valid, billiardsPlan.safeParse(candidate).success, JSON.stringify(candidate));
  }

  const manup = { ...initial("pool-duel"), requirement: "range", systemId: "manup.pool9.high-rack.2023",
    systemVersion: 1, source: "external-unverified", min: 7, max: 8 };
  assert.equal(parseAssessment({ ...manup, formatId: "pool-10" }, "billiards"), null);
  assert.equal((await db.query("select sportmap.valid_sport_assessment('billiards',$1,'game') valid",
    [JSON.stringify({ ...manup, formatId: "pool-10" })])).rows[0].valid, false);
  const selfCarom = { ...initial("carom-duel"), formatId: "carom-1", requirement: "range",
    systemId: "sportmap.carom.self", systemVersion: 1, source: "self", min: 3, max: 3,
    metrics: { caromAverage: 0.8, sampleGames: 6 }, context: { averageContext: "casual" } };
  const [times] = (await db.query(`select
    to_char((now()+interval '45 minutes') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') as starts,
    to_char((now()+interval '55 minutes') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') as moved`)).rows;
  const create = async (values = {}, request = randomUUID()) => {
    const { plan, preset, assessment, participantLimit, simultaneous, slots, guests, duration } = {
      plan: poolRules, preset: "pool-duel", assessment: manup, participantLimit: 2, simultaneous: 2, slots: 1, guests: [], ...values,
    };
    const status = await rpc(host, "sportmap_create_preset_session", request, "VN", "billiards",
      JSON.stringify({ kind: "catalog", venueId: venue }), times.starts, slots, "all", "{}", "",
      JSON.stringify({ cost: "shared", billiards: plan, duration }), null, JSON.stringify(assessment), null, null,
      JSON.stringify({ participantLimit, simultaneous, hostPlays: true }), JSON.stringify(guests), preset, 1, "Bi-a QA " + preset);
    return [status, "game-" + request];
  };
  assert.equal((await create({ plan: caromRules, preset: "carom-duel", assessment: { ...selfCarom, context: {} } }))[0], "invalid_billiards");
  assert.equal((await create({ plan: { ...poolRules, target: null, handicap: null } }))[0], "invalid_brief");
  assert.equal((await create({ slots: 2, participantLimit: 3 }))[0], "invalid_billiards");
  const [created, duel] = await create();
  assert.equal(created, "created");
  const [createdCarom, carom] = await create({ plan: caromRules, preset: "carom-duel", assessment: selfCarom });
  assert.equal(createdCarom, "created");
  const [createdPractice, practiceGame] = await create({ plan: practice, preset: "practice", assessment: initial("practice"), duration: 50 });
  assert.equal(createdPractice, "created");

  const skill = (systemId, source, value) => ({ systemId, systemVersion: 1, source, min: value, max: value });
  const poolSearch = { version: 2, sportId: "billiards", disciplineId: "pool", formatIds: ["pool-9"],
    level: skill(manup.systemId, manup.source, 7) };
  assert.equal(searchCriteriaSchema.safeParse(poolSearch).success, true);
  const invalidSearch = { ...poolSearch, formatIds: ["pool-8"] };
  assert.equal(searchCriteriaSchema.safeParse(invalidSearch).success, false);
  assert.equal((await db.query("select sportmap.valid_game_search_criteria($1) valid", [JSON.stringify(invalidSearch)])).rows[0].valid, false);
  const ids = async criteria => {
    const query = new PgDialect().sqlToQuery(discoverGamesQuery("VN", {
      area: { mode: "bounds", bounds: { west: 101.8, south: 7.8, east: 116, north: 23.5 } }, sportId: "billiards", criteria,
    }, new Date(), undefined, true, true));
    return (await as(null, query.sql, query.params, "sportmap_discovery_reader")).map(row => row.game.id);
  };
  assert.deepEqual(await ids(poolSearch), [duel]);
  assert.deepEqual(await ids({ ...poolSearch, level: skill("sportmap.pool.self", "self", 3) }), ["qa-old-pool"]);
  const caromSearch = { version: 2, sportId: "billiards", disciplineId: "carom", formatIds: ["carom-1"],
    level: skill(selfCarom.systemId, selfCarom.source, 3) };
  assert.deepEqual(await ids(caromSearch), [carom]);
  assert.equal(searchMatchKind({ sportId: "billiards", assessment: selfCarom }, poolSearch), null);
  for (const [formats, assessment, preset, plan] of [
    [["pool-8", "pool-10"], oldPool, "pool-duel", poolRules],
    [["carom-free", "carom-3"], selfCarom, "carom-duel", caromRules],
  ]) {
    for (const formatId of formats) {
      const [status, game] = await create({ plan, preset, assessment: { ...assessment, formatId } });
      assert.equal(status, "created", formatId);
      const criteria = {
        version: 2, sportId: "billiards", disciplineId: assessment.disciplineId, formatIds: [formatId],
        level: skill(assessment.systemId, assessment.source, 3),
      };
      assert.equal(searchCriteriaSchema.safeParse(criteria).success, true, formatId);
      const expected = formatId === "pool-8" ? [game, practiceGame] : [game];
      assert.deepEqual((await ids(criteria)).sort(), expected.sort(), formatId);
    }
  }
  const wrongCaromSystem = { ...caromSearch, level: skill("sportmap.pool.self", "self", 3) };
  assert.equal(searchCriteriaSchema.safeParse(wrongCaromSystem).success, false);
  assert.equal((await db.query("select sportmap.valid_game_search_criteria($1) valid",
    [JSON.stringify(wrongCaromSystem)])).rows[0].valid, false);

  const agree = (actor, id, revision, operation) => rpc(actor, "sportmap_accept_billiards_slot", id, revision, operation);
  assert.equal(await rpc(player, "sportmap_request_slot", duel, 0), "billiards_consent_required");
  assert.equal(await rpc(host, "sportmap_reserve_guest_seat", duel, 0, randomUUID(), "Khách thử", null), "unavailable");
  assert.equal(await agree(host, duel, 0, "request"), "unavailable");
  assert.equal(await agree(player, duel, 0, "request"), "pending");
  assert.equal(await agree(player, duel, 0, "request"), "pending");
  assert.equal(await rpc(host, "sportmap_decide_slot", duel, player, true, 0), "confirmed");
  await assert.rejects(as(outsider, "select * from sportmap.billiards_slot_agreements"), /permission denied/);
  assert.equal(await rpc(player, "sportmap_editable_billiards_plan", duel), null);
  assert.equal(editableBilliardsPlan.parse(await rpc(host, "sportmap_editable_billiards_plan", duel)).playing, 2);
  const change = (revision, plan, format, key = randomUUID(), duration = null, playing = 2) =>
    rpc(host, "sportmap_change_billiards_plan", duel, revision, key, format, JSON.stringify(plan), duration, playing);
  const changed = { ...poolRules, handicap: { ...poolRules.handicap, amount: 1 } };
  const changeRequest = randomUUID();
  assert.equal(await change(0, changed, "pool-9", changeRequest), "rescheduled");
  assert.equal(await change(0, changed, "pool-9", changeRequest), "rescheduled");
  assert.equal(await change(0, poolRules, "pool-9"), "stale");
  assert.deepEqual(await rpc(player, "sportmap_my_billiards_reconfirmations"), [duel]);
  assert.equal(await rpc(player, "sportmap_reconfirm_slot", duel, 1), "billiards_consent_required");
  assert.equal(await agree(player, duel, 0, "reconfirm"), "stale");
  assert.equal(await agree(player, duel, 1, "reconfirm"), "confirmed");
  const [history] = (await db.query("select brief from sportmap.game_schedule_history where game_id=$1 and revision=0", [duel])).rows;
  assert.equal(history.brief.billiards.handicap.amount, 2);
  const [notice] = (await db.query(`select count(*)::int n from sportmap.game_inbox i join sportmap.game_events e on e.id=i.event_id
    where i.recipient_id=$1 and e.game_id=$2 and e.kind='GameRescheduled'`, [player, duel])).rows;
  assert.equal(notice.n, 1);

  await db.query(`insert into sportmap.billiards_venue_tables(venue_id,disciplines,source_url,checked_at,version)
    values($1,array['pool'],'https://example.test/board',now(),1)`, [venue]);
  assert.equal(await change(1, caromRules, "carom-1"), "incompatible");
  assert.equal((await create({ plan: caromRules, preset: "carom-duel", assessment: selfCarom }))[0], "incompatible_billiards_table");
  await db.query("update sportmap.billiards_venue_tables set disciplines=array['pool','carom'] where venue_id=$1", [venue]);
  assert.equal(await change(1, caromRules, "carom-1"), "rescheduled");
  const after = (await db.query("select sport_domain,brief,open_slots from sportmap.games where id=$1", [duel])).rows[0];
  assert.equal(after.sport_domain.disciplineId, "carom");
  assert.equal(after.sport_domain.systemId, undefined);
  assert.equal(after.brief.billiards.handicap.unit, "points");
  assert.equal(after.open_slots, 0);
  assert.equal(await agree(player, duel, 2, "reconfirm"), "confirmed");
  assert.equal(await rpc(host, "sportmap_billiards_duel_result", duel), null);
  await db.query("update sportmap.games set starts_at=now()-interval '1 minute' where id=$1", [duel]);
  const record = (actor, expected, request = randomUUID(), hostScore = 25) =>
    rpc(actor, "sportmap_record_billiards_duel_result", duel, 2, expected, request, hostScore, 22);
  assert.equal(await record(player, 0), "unavailable");
  assert.equal(await record(host, 0, randomUUID(), 26), "invalid");
  const resultRequest = randomUUID();
  assert.equal(await record(host, 0, resultRequest), "saved");
  assert.equal(await record(host, 0, resultRequest), "saved");
  assert.equal(await record(host, 0), "stale");
  assert.equal(await rpc(outsider, "sportmap_billiards_duel_result", duel), null);
  const result = await rpc(player, "sportmap_billiards_duel_result", duel);
  assert.equal(result.discipline, "carom");
  assert.equal(result.hostScore, 25);
  assert.equal(result.canEdit, false);
  assert.deepEqual((await db.query("select sport_domain from sportmap.games where id=$1", [duel])).rows[0].sport_domain, after.sport_domain);

  const [rotationStatus, rotationId] = await create({ plan: rotationPlan, preset: "rotation", assessment: initial("rotation"),
    participantLimit: 5, simultaneous: 4, guests: [null, null, null], duration: 90 });
  assert.equal(rotationStatus, "created");
  const readBoard = async () => courtRotation.parse(await rpc(host, "sportmap_court_rotation", rotationId));
  const board = await readBoard();
  assert.equal(board.resource, "table");
  assert.equal(board.people.length, 4);
  assert.equal(await rpc(outsider, "sportmap_court_rotation", rotationId), null);
  const round = (version, operation, seat = null, presence = null, assignments = null) => rpc(host,
    "sportmap_update_court_rotation_v2", rotationId, 0, version, randomUUID(), operation, seat, presence,
    assignments && JSON.stringify(assignments), null);
  for (const [i, seat] of board.people.entries()) assert.equal(await round(i, "presence", seat.key, "ready"), "saved");
  const layout = suggestRound(await readBoard());
  assert.deepEqual(Object.values(layout).map(pick => pick.court).sort(), [1, 1, 2, 2]);
  assert.equal(await round(4, "start", null, null, layout), "saved");
  assert.equal(await round(5, "finish"), "saved");
  assert.equal((await readBoard()).rounds, 1);
  assert.equal((await db.query("select open_slots from sportmap.games where id=$1", [rotationId])).rows[0].open_slots, 1);
});
