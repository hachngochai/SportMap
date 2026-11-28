import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PgDialect } from "drizzle-orm/pg-core";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { basketballPlan, basketballCapacityMatches } from "../src/modules/games/basketball/plan.ts";
import { courtRotation, suggestRound } from "../src/modules/games/court-rotation.ts";
import { presetAssessment, sessionPresets } from "../src/modules/games/session-presets.ts";
import { basketballMatchTerms, teamMatch, teamMatchFormats } from "../src/modules/groups/team-match.ts";
import { footballMatch } from "../src/modules/groups/football-match.ts";
import { discoverGamesQuery } from "../src/modules/map/discovery-query.ts";

const venue = "sample-basketball";
const pickup = {
  version: 1, program: "pickup", court: "half", courts: ["Sân A"], hoops: 1, access: "public-shared",
  environment: "outdoor", lights: "unavailable", intensity: "steady", newcomers: true,
  ballProvider: "host", ballSize: "7", preferences: ["guard"], rotation: "winner-stays", round: { kind: "points", value: 11 },
};
const practice = { ...pickup, program: "skills", round: null, rotation: null, preferences: [] };
const recruit = { ...pickup, program: "recruit", court: "full", hoops: 2, rotation: "even" };

test("BB01–BB06: use the same ledger for people, check rotations and negotiate team terms separately", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db, { through: "20261119002400_v5_basketball_court_rotation.sql" });
  await db.exec(`update sportmap.countries set session_locations_enabled=true,core_features_enabled=true,sport_groups_enabled=true,game_inbox_enabled=true where code='VN';
    update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true`);
  const [host, player, second, outsider] = Array.from({ length: 4 }, () => randomUUID());
  for (const id of [host, player, second, outsider]) await db.query("insert into auth.users(id) values($1)", [id]);
  const as = (actor, query, args = [], role = "authenticated") => db.transaction(async tx => {
    await tx.exec("set local role " + role);
    if (actor) await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query(query, args)).rows;
  });
  const rpc = async (actor, name, ...args) =>
    (await as(actor, "select public." + name + "(" + args.map((_, i) => "$" + (i + 1)).join(",") + ") value", args))[0].value;
  const [time] = (await db.query(`select
    to_char((now()+interval '45 minutes') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') local,
    to_char((now()+interval '55 minutes') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') moved,
    to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') match`)).rows;

  const makeTeam = async (actor, sport, location, name) => {
    const id = randomUUID();
    assert.equal(await rpc(actor, "sportmap_create_sport_group", "VN", id, "team", name, location, sport, 1, "19:00", 10, null), "saved");
    return { id, ...(await db.query("select team_code from sportmap.sport_groups where id=$1", [id])).rows[0] };
  };
  const footballHome = await makeTeam(host, "football", "sample-binh-thanh", "Đội bóng đá nhà QA");
  const footballAway = await makeTeam(player, "football", "sample-binh-thanh", "Đội bóng đá khách QA");
  const footballTerms = { venueId: "sample-binh-thanh", formatId: "7v7", intensity: "friendly", duration: 60, fee: { cost: "free" } };
  const prior = randomUUID();
  const legacyProposal = ["VN", prior, footballHome.id, footballAway.team_code, time.match, JSON.stringify(footballTerms)];
  assert.equal(await rpc(host, "sportmap_propose_football_match", ...legacyProposal), "saved");
  await db.exec(await readFile(new URL("../../../supabase/migrations/20261119002500_v5_team_match_sports.sql", import.meta.url), "utf8"));
  assert.equal(await rpc(host, "sportmap_propose_football_match", ...legacyProposal), "saved");
  assert.equal(footballMatch.parse(await rpc(host, "sportmap_football_match", "VN", prior)).terms.formatId, "7v7");
  assert.equal(teamMatch.parse(await rpc(player, "sportmap_team_match_v2", "VN", prior)).sport, "football");
  assert.equal(await rpc(player, "sportmap_update_football_match", "VN", prior, 0, randomUUID(), "accepted", null, null), "saved");
  assert.equal((await db.query("select count(*)::int n from sportmap.football_match_revisions where invite_id=$1", [prior])).rows[0].n, 1);

  const presets = sessionPresets("basketball", true, true);
  assert.deepEqual(presets.map(item => item.id), ["pickup", "recruit", "team-match", "skills"]);
  const appPresets = presets.filter(item => item.destination === "game").map(item => ({
    preset_id: item.id, default_format: item.formatId, default_purpose: item.purpose, version: 1,
  }));
  assert.deepEqual((await db.query(`select preset_id,default_format,default_purpose,version from sportmap.session_preset_catalog
    where sport_id='basketball' order by preset_id`)).rows, appPresets.sort((a, b) => a.preset_id.localeCompare(b.preset_id)));
  for (const candidate of [pickup, practice, recruit, { ...pickup, hoops: 0 }, { ...recruit, hoops: 1 },
    { ...pickup, courts: ["Sân A", "sân a"] }, { ...pickup, preferences: ["center", "center"] },
    { ...practice, rotation: "even" }, { ...pickup, round: { kind: "minutes", value: 121 } }]) {
    const row = (await db.query("select sportmap.valid_basketball_plan($1) valid", [JSON.stringify(candidate)])).rows[0];
    assert.equal(row.valid, basketballPlan.safeParse(candidate).success, JSON.stringify(candidate));
  }
  for (const [plan, format, simultaneous] of [[pickup, "3v3", 6], [pickup, "3v3", 7], [pickup, "5v5", 10],
    [recruit, "5v5", 10], [recruit, "5v5", 11], [practice, "3v3", 9], [pickup, "doubles", 4]]) {
    const row = (await db.query("select sportmap.valid_basketball_capacity($1,$2,$3) valid", [JSON.stringify(plan), format, simultaneous])).rows[0];
    assert.equal(row.valid, basketballCapacityMatches(plan, format, simultaneous));
  }
  assert.deepEqual(teamMatchFormats("basketball").map(format => format.id), ["3v3", "5v5"]);

  const assessment = (id, format) => ({ ...presetAssessment("basketball", presets.find(item => item.id === id)), formatId: format });
  const defaults = { plan: pickup, preset: "pickup", format: "3v3", simultaneous: 6, total: 10, guests: 6, slots: 3 };
  const create = async (values = {}, key = randomUUID()) => {
    const { plan, preset, format, simultaneous, total, guests, slots } = { ...defaults, ...values };
    const terms = JSON.stringify({ cost: "free", basketball: plan });
    const capacity = JSON.stringify({ participantLimit: total, simultaneous, hostPlays: true });
    const result = await rpc(host, "sportmap_create_preset_session", key, "VN", "basketball",
      JSON.stringify({ kind: "catalog", venueId: venue }), time.local, slots, "all", "{}", "", terms, null,
      JSON.stringify(values.skill ?? assessment(preset, format)), null, null, capacity, JSON.stringify(Array(guests).fill(null)),
      preset, 1, "Bóng rổ QA " + preset);
    return [result, "game-" + key];
  };
  assert.equal((await create({ simultaneous: 7 }))[0], "invalid_basketball");
  assert.equal((await create({ preset: "recruit" }))[0], "invalid_preset");
  assert.equal((await create({ plan: recruit, preset: "recruit", format: "5v5", simultaneous: 10 }))[0], "created");
  const skill = { ...assessment("skills", "3v3"), requirement: "range", systemId: "sportmap.basketball.self",
    systemVersion: 1, source: "self", min: 2, max: 3 };
  const [savedPractice, practiceGame] = await create({ plan: practice, preset: "skills", simultaneous: 8, skill });
  assert.equal(savedPractice, "created");
  assert.equal(await rpc(host, "sportmap_court_rotation", practiceGame), null);
  const key = randomUUID();
  const [savedGame, game] = await create({}, key);
  assert.equal(savedGame, "created");
  assert.equal((await create({}, key))[0], "created");
  const findFor = async (sportId, systemId) => {
    const filter = { version: 2, sportId, purpose: "practice", level: { systemId, systemVersion: 1, source: "self", min: 3, max: 3 } };
    const query = new PgDialect().sqlToQuery(discoverGamesQuery("VN", {
      area: { mode: "bounds", bounds: { west: 101.8, south: 7.8, east: 116, north: 23.5 } }, sportId, criteria: filter,
    }, new Date(), undefined, true, true));
    return (await as(null, query.sql, query.params, "sportmap_discovery_reader")).map(row => row.game.id);
  };
  assert.deepEqual(await findFor("basketball", "sportmap.basketball.self"), [practiceGame]);
  assert.deepEqual(await findFor("basketball", "sportmap.football.self"), []);
  assert.equal(await rpc(player, "sportmap_request_slot", game, 0), "pending");
  assert.equal(await rpc(host, "sportmap_decide_slot", game, player, true, 0), "confirmed");

  const getBoard = async (actor, gameId = game) => courtRotation.parse(await rpc(actor, "sportmap_court_rotation", gameId));
  const update = (actor, version, operation, { seat = null, presence = null, picks = null, winners = null,
    request = randomUUID(), revision = 0, gameId = game } = {}) =>
    rpc(actor, "sportmap_update_court_rotation_v2", gameId, revision, version, request, operation, seat, presence,
      picks && JSON.stringify(picks), winners && JSON.stringify(winners));
  assert.equal(await rpc(outsider, "sportmap_court_rotation", game), null);
  const board = await getBoard(host);
  assert.equal(board.people.length, 8);
  assert.equal(board.playersPerSide, 3);
  assert.equal(board.winnerStays, true);
  assert.equal(await update(player, 0, "presence", { seat: board.people[0].key, presence: "ready" }), "forbidden");
  for (const [i, person] of board.people.entries()) {
    assert.equal(await update(host, i, "presence", { seat: person.key, presence: "ready" }), "saved");
  }
  const first = suggestRound(await getBoard(host));
  assert.equal(Object.keys(first).length, 6);
  assert.equal(Object.values(first).filter(pick => pick.side === "a").length, 3);
  const waiting = board.people.filter(person => !first[person.key]);
  assert.equal(waiting.length, 2);
  assert.equal(await update(host, 8, "start", { picks: { ...first, [waiting[0].key]: { court: 1, side: "b" } } }), "invalid");
  const started = randomUUID();
  assert.equal(await update(host, 8, "start", { picks: first, request: started }), "saved");
  assert.equal(await update(host, 8, "start", { picks: first, request: started }), "saved");
  assert.deepEqual((await getBoard(host)).liveCourts, [1]);
  assert.deepEqual((await getBoard(player)).liveCourts, []);
  assert.equal(await update(host, 9, "finish", { winners: { 2: "a" } }), "invalid");
  const finished = randomUUID();
  assert.equal(await update(host, 9, "finish", { winners: { 1: "a" }, request: finished }), "saved");
  assert.equal(await update(host, 9, "finish", { winners: { 1: "a" }, request: finished }), "saved");
  const next = await getBoard(host);
  assert.equal(next.rounds, 1);
  const nextPicks = suggestRound(next);
  for (const [seat, pick] of Object.entries(first).filter(([, pick]) => pick.side === "a")) assert.deepEqual(nextPicks[seat], pick);
  assert.ok(waiting.every(person => nextPicks[person.key]?.side === "b"));
  assert.equal((await db.query("select open_slots from sportmap.games where id=$1", [game])).rows[0].open_slots, 2);

  const [savedEven, evenGame] = await create({ plan: { ...pickup, rotation: "even" } });
  assert.equal(savedEven, "created");
  const evenBoard = await getBoard(host, evenGame);
  assert.equal(evenBoard.winnerStays, false);
  assert.equal(evenBoard.people.length, 7);
  for (const [i, person] of evenBoard.people.entries()) {
    assert.equal(await update(host, i, "presence", { seat: person.key, presence: "ready", gameId: evenGame }), "saved");
  }
  const evenFirst = suggestRound(await getBoard(host, evenGame));
  const sitting = evenBoard.people.filter(person => !evenFirst[person.key]);
  assert.equal(sitting.length, 1);
  assert.equal(await update(host, 7, "start", { picks: evenFirst, gameId: evenGame }), "saved");
  assert.equal(await update(host, 8, "finish", { gameId: evenGame }), "saved");
  const evenNext = await getBoard(host, evenGame);
  assert.deepEqual(evenNext.retained, {});
  assert.ok(suggestRound(evenNext)[sitting[0].key]);
  assert.equal((await db.query("select open_slots from sportmap.games where id=$1", [evenGame])).rows[0].open_slots, 3);

  const samePlace = JSON.stringify({ kind: "catalog", venueId: venue });
  const originalSkill = JSON.stringify(assessment("pickup", "3v3"));
  const move = randomUUID();
  assert.equal(await rpc(host, "sportmap_reschedule_session", move, game, 0, samePlace, time.moved, originalSkill), "rescheduled");
  assert.equal(await rpc(host, "sportmap_reschedule_session", move, game, 0, samePlace, time.moved, originalSkill), "rescheduled");
  assert.equal(await update(host, 10, "start", { picks: nextPicks }), "stale");
  const [revision] = (await db.query(`select g.schedule_revision,p.status,
    (select count(*)::int from sportmap.game_inbox i join sportmap.game_events e on e.id=i.event_id
    where i.recipient_id=$2 and e.game_id=$1 and e.kind='GameRescheduled') notices
    from sportmap.games g join sportmap.participations p on p.game_id=g.id where g.id=$1 and p.player_id=$2`, [game, player])).rows;
  assert.deepEqual(revision, { schedule_revision: 1, status: "needs_reconfirmation", notices: 1 });
  assert.equal(await rpc(player, "sportmap_reconfirm_slot", game, 1), "confirmed");
  assert.deepEqual((await getBoard(host)).retained, {});
  const [originalCourt] = (await db.query("select city_id,extensions.st_x(point) lng,extensions.st_y(point) lat from sportmap.venues where id=$1", [venue])).rows;
  const alternative = JSON.stringify({ kind: "facility", cityId: originalCourt.city_id, name: "Sân bóng rổ QA mới",
    address: "Gần cổng quảng trường", point: { lng: originalCourt.lng, lat: originalCourt.lat }, publicAcknowledged: true });
  assert.equal(await rpc(host, "sportmap_reschedule_session", randomUUID(), game, 1, alternative, time.moved,
    JSON.stringify({ ...assessment("pickup", "3v3"), purpose: "practice" })), "rescheduled");
  const [moved] = (await db.query(`select g.brief->'basketball' current,h.brief->'basketball' previous
    from sportmap.games g join sportmap.game_schedule_history h on h.game_id=g.id and h.revision=1 where g.id=$1`, [game])).rows;
  assert.equal(moved.previous.access, "public-shared");
  assert.equal(moved.current.access, "unknown");
  assert.equal(moved.current.lights, "unknown");

  const home = await makeTeam(host, "basketball", venue, "Đội bóng rổ nhà QA");
  const away = await makeTeam(player, "basketball", venue, "Đội bóng rổ khách QA");
  const third = await makeTeam(second, "basketball", venue, "Đội bóng rổ thứ ba QA");
  const terms = {
    venueId: venue, formatId: "3v3", intensity: "friendly", duration: 90, fee: { cost: "free" },
    basketball: { court: "half", access: "public-shared", round: { kind: "points", value: 11 } },
  };
  assert.equal(basketballMatchTerms.safeParse(terms).success, true);
  const propose = (id, code, plan = terms) =>
    rpc(host, "sportmap_propose_team_match_v2", "VN", "basketball", id, home.id, code, time.match, JSON.stringify(plan));
  const read = (actor, id) => rpc(actor, "sportmap_team_match_v2", "VN", id);
  const change = (actor, id, operation, revision = 0, plan = null, request = randomUUID(), sport = "basketball") =>
    rpc(actor, "sportmap_update_team_match_v2", "VN", sport, id, revision, request, operation,
      plan ? time.match : null, plan && JSON.stringify(plan));
  assert.equal(await propose(randomUUID(), away.team_code, { ...terms, formatId: "5v5" }), "invalid");
  assert.equal(await propose(randomUUID(), footballAway.team_code), "unavailable");
  assert.equal(await rpc(host, "sportmap_send_team_invite", "VN", randomUUID(), home.id, away.team_code, time.match), "unavailable");
  const invite = randomUUID(), other = randomUUID();
  assert.equal(await propose(invite, away.team_code), "saved");
  assert.equal(await propose(invite, away.team_code), "saved");
  assert.equal(await propose(other, third.team_code), "saved");
  assert.equal(await read(outsider, invite), null);
  assert.equal(await rpc(player, "sportmap_football_match", "VN", invite), null);
  assert.equal(await change(player, invite, "accepted", 0, null, randomUUID(), "football"), "unavailable");
  assert.equal(await change(host, invite, "accepted"), "unavailable");
  const updated = { ...terms, formatId: "5v5", basketball: { court: "full", access: "host-arranged", round: { kind: "minutes", value: 10 } } };
  assert.equal(await change(player, invite, "revise", 0, updated), "saved");
  assert.equal(await change(host, invite, "accepted"), "stale");
  assert.deepEqual(teamMatch.parse(await read(host, invite)).terms, updated);
  const accept = randomUUID();
  assert.equal(await change(host, invite, "accepted", 1, null, accept), "saved");
  assert.equal(await change(host, invite, "accepted", 1, null, accept), "saved");
  assert.equal(await change(second, other, "accepted"), "full");
  assert.equal(await change(player, invite, "cancelled", 1), "saved");
  assert.equal(await change(second, other, "accepted"), "saved");
  assert.equal((await db.query("select count(*)::int n from sportmap.participations")).rows[0].n, 1);
  assert.equal((await db.query("select count(*)::int n from sportmap.team_match_revisions where invite_id=$1", [invite])).rows[0].n, 2);

  await db.exec(await readFile(new URL("../../../supabase/migrations/20261119002600_v5_team_opponent_posts.sql", import.meta.url), "utf8"));
  const post = randomUUID();
  const publish = (actor, chosen = away.id, format = "3v3") => rpc(actor, "sportmap_create_team_opponent_intent_v2",
    post, "basketball", "ho-chi-minh-city", "Tìm đội bóng rổ QA cuối tuần", "weekend", format, "friendly", chosen);
  assert.equal(await publish(outsider), "invalid");
  assert.equal(await publish(player), "saved");
  assert.equal(await publish(player), "saved");
  assert.equal(await publish(player, null), "unavailable");
  const boardFilter = format => rpc(host, "sportmap_play_intents_page_v3", "VN", "ho-chi-minh-city", "basketball",
    false, null, "opponent", format, "friendly");
  assert.equal((await boardFilter("5v5")).intents.length, 0);
  assert.equal((await boardFilter("3v3")).intents[0].opponent_ready, true);
  const published = await rpc(host, "sportmap_opponent_target_v2", "VN", post);
  assert.deepEqual(published, { name: "Đội bóng rổ khách QA", sport: "basketball", formatId: "3v3", intensity: "friendly" });
  assert.equal(await rpc(player, "sportmap_opponent_target_v2", "VN", post), null);
  const fromPost = (actor, request) => rpc(actor, "sportmap_propose_team_match_from_post", "VN", "basketball", request,
    home.id, post, time.match, JSON.stringify(terms));
  const postProposal = randomUUID();
  assert.equal(await fromPost(outsider, postProposal), "unavailable");
  assert.equal(await fromPost(host, postProposal), "saved");
  assert.equal(await rpc(player, "sportmap_cancel_play_intent", post), "saved");
  assert.equal(await fromPost(host, postProposal), "saved");
  assert.equal(await fromPost(host, randomUUID()), "unavailable");
  assert.equal(await rpc(host, "sportmap_opponent_target_v2", "VN", post), null);
});
