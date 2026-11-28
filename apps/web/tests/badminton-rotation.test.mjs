import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { defaultBadmintonPlan } from "../src/modules/games/badminton/plan.ts";
import { courtGrouping, courtRotation, suggestRound } from "../src/modules/games/court-rotation.ts";

test("BD02/BD05: a badminton round uses checked-in slots, keeps consented pairs together and leaves admission unchanged", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db, { through: "20261119005400_v5_account_avatar_presence.sql" });
  await db.exec("update sportmap.countries set session_locations_enabled=true,core_features_enabled=true where code='VN'");
  const host = randomUUID(), pair = [randomUUID(),randomUUID()], third = randomUUID(), stranger = randomUUID();
  for (const user of [host,...pair,third,stranger]) await db.query("insert into auth.users(id) values($1)", [user]);
  for (const [index,player] of pair.entries()) await db.query(
    "insert into sportmap.player_profiles(user_id,city_id,display_name) values($1,'ho-chi-minh-city',$2)", [player,"Bạn QA "+index]);
  const plan = { ...defaultBadmintonPlan("doubles"), mode: "fixed", courts: ["Sân A", "Sân B"] };
  const game = "qa-badminton-round";
  const link = randomUUID();
  await db.transaction(async tx => {
    await tx.query(`insert into sportmap.games(id,sport_id,venue_id,host_user_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,sport_domain,brief)
      values($1,'badminton','sample-thao-dien',$2,'Bảng lượt QA','Court rounds QA',now()+interval '30 minutes',4,'all',0,'open',$3,$4)`,
      [game, host, '{"version":1,"sportId":"badminton","disciplineId":"badminton","formatId":"doubles","requirement":"any","metrics":{},"context":{}}',
        JSON.stringify({ badminton: plan })]);
    await tx.query("insert into sportmap.session_capacity values($1,6,4,true,sha256('synthetic'))", [game]);
    await tx.query("insert into sportmap.participations(game_id,player_id,status) values($1,$2,'confirmed'),($1,$3,'pending')",
      [game,third,stranger]);
    await tx.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status) values($1,$2,$3,'badminton','accepted')",
      [link,...pair]);
  });
  const as = (actor, sql, args) => db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query("select "+sql+" as result", args)).rows[0].result;
  });
  const read = actor => as(actor, "public.sportmap_badminton_rotation($1)", [game]);
  const update = (actor, version, operation, seat = null, present = null, picks = null, key = randomUUID()) =>
    as(actor, "public.sportmap_update_badminton_rotation($1,0,$2,$3,$4,$5,$6,$7)",
      [game,version,key,operation,seat,present,picks===null?null:JSON.stringify(picks)]);

  const pairAction = (actor, operation, target) => as(actor, "public.sportmap_change_game_pair($1,0,$2,$3)", [game,operation,target]);
  assert.equal(await pairAction(pair[0], "invite", link), "invited");
  const [{ id: pairId }] = (await db.query("select id from sportmap.game_pair_requests where game_id=$1", [game])).rows;
  assert.equal(await pairAction(host, "approve", pairId), "unavailable");
  assert.equal(await pairAction(pair[1], "accept", pairId), "pending");
  assert.equal(await pairAction(host, "approve", pairId), "approved");
  const upgrade = await readFile(new URL("../../../supabase/migrations/20261119005500_v5_court_pair_allocations.sql", import.meta.url), "utf8");
  await db.exec(upgrade);
  assert.equal((await db.query("select count(*)::int n from sportmap.participations where court_pair_id=$1", [pairId])).rows[0].n,2);

  assert.equal(await read(stranger), null);
  const before = courtRotation.parse(await read(host));
  assert.equal(before.people.length, 4);
  assert.equal(before.canRun, true);
  assert.ok(before.people.every(person=>person.status==="absent"));
  const [pairedA,pairedB] = before.people.filter(person=>person.pairedWith);
  assert.equal(pairedA.pairedWith,pairedB.key);
  assert.equal(await update(third,0,"presence",before.people[0].key,"ready"), "forbidden");
  assert.equal(await update(host,0,"presence","b".repeat(64),"ready"), "invalid");
  assert.equal(await update(host,0,"start",null,null,{ [pairedA.key]:{court:1,side:"a"} }), "invalid");
  for (const [i, person] of before.people.entries())
    assert.equal(await update(host,i,"presence",person.key,"ready"), "saved");
  assert.equal(await update(host,0,"presence",before.people[0].key,"absent"), "stale");
  const current = courtRotation.parse(await read(host));
  const picks = suggestRound(current);
  assert.equal(Object.keys(picks).length,4);
  assert.deepEqual(picks[pairedA.key],picks[pairedB.key]);
  const other = current.people.find(person=>!person.pairedWith && picks[person.key].side!==picks[pairedA.key].side);
  const split = { ...picks, [pairedA.key]:picks[other.key], [other.key]:picks[pairedA.key] };
  assert.equal(await update(host,4,"start",null,null,split), "pairs");
  const start = randomUUID();
  assert.equal(await update(host,4,"start",null,null,picks,start), "saved");
  assert.equal(await update(host,4,"start",null,null,picks,start), "saved");
  assert.equal(await update(host,5,"presence",pairedA.key,"rest"), "playing");
  assert.equal(courtRotation.parse(await read(third)).running, true);
  const finish = randomUUID();
  assert.equal(await update(host,5,"finish",null,null,null,finish), "saved");
  assert.equal(await update(host,5,"finish",null,null,null,finish), "saved");
  assert.equal(await update(host,6,"presence",pairedA.key,"rest"), "saved");
  const final = courtRotation.parse(await read(host));
  assert.equal(final.running,false);
  assert.equal(final.rounds,1);
  assert.ok(final.people.every(person=>person.played===1));
  assert.deepEqual(suggestRound(final), {});
  const beginner = randomUUID(), advanced = randomUUID();
  const groups = {
    groups: { [beginner]: "Đón người mới", [advanced]: "Cùng trình" },
    courts: { 1: advanced, 2: beginner },
    seats: Object.fromEntries(final.people.map(person => [person.key, beginner])),
  };
  assert.ok(courtGrouping.safeParse(groups).success);
  assert.equal(courtGrouping.safeParse({ ...groups, courts: { 1: beginner } }).success, false);
  assert.equal(await update(third,7,"groups",null,null,groups), "forbidden");
  assert.equal(await update(host,7,"groups",null,null,{ ...groups, courts: { 1: advanced, 3: beginner } }), "invalid");
  assert.equal(await update(host,7,"groups",null,null,{ ...groups, seats: { ...groups.seats, [pairedA.key]: advanced } }), "pairs");
  const saveGroups = randomUUID();
  assert.equal(await update(host,7,"groups",null,null,groups,saveGroups), "saved");
  assert.equal(await update(host,7,"groups",null,null,groups,saveGroups), "saved");
  assert.equal(courtRotation.parse(await read(third)).grouping, null);
  assert.equal(await update(host,8,"presence",pairedA.key,"ready"), "saved");
  const grouped = courtRotation.parse(await read(host));
  assert.deepEqual(grouped.grouping, groups);
  const beginnerRound = suggestRound(grouped);
  assert.equal(Object.keys(beginnerRound).length,4);
  assert.ok(Object.values(beginnerRound).every(pick => pick.court === 2));
  assert.deepEqual(beginnerRound[pairedA.key],beginnerRound[pairedB.key]);
  assert.equal(await update(host,9,"start",null,null,beginnerRound), "saved");
  assert.equal(await update(host,10,"groups",null,null,groups), "playing");
  assert.equal(await update(host,10,"finish"), "saved");
  const [slots] = (await db.query("select open_slots from sportmap.games where id=$1", [game])).rows;
  assert.equal(slots.open_slots,2);
  assert.equal((await db.query("select count(*)::int n from sportmap.participations where game_id=$1 and status='confirmed'", [game])).rows[0].n,3);

  const withdraw = actor => as(actor, "public.sportmap_withdraw_slot($1,0)", [game]);
  assert.equal(await withdraw(pair[0]), "withdrawn");
  assert.equal(await as(pair[0], "public.sportmap_request_slot($1,0)", [game]), "pending");
  assert.equal(await as(host, "public.sportmap_decide_slot($1,$2,true,0)", [game,pair[0]]), "confirmed");
  assert.ok(courtRotation.parse(await read(host)).people.every(person => !person.pairedWith));
  for (const actor of pair) assert.equal(await withdraw(actor), "withdrawn");
  assert.equal(await pairAction(pair[0], "invite", link), "invited");
  const [{ id: freshPair }] = (await db.query("select id from sportmap.game_pair_requests where game_id=$1 and status='invited'", [game])).rows;
  assert.equal(await pairAction(pair[1], "accept", freshPair), "pending");
  assert.equal(await pairAction(host, "approve", freshPair), "approved");
  assert.equal(await pairAction(host, "approve", freshPair), "approved");
  assert.equal(courtRotation.parse(await read(host)).people.filter(person => person.pairedWith).length,2);
  assert.equal((await db.query("select count(*)::int n from sportmap.participations where court_pair_id=$1", [freshPair])).rows[0].n,2);
});

test("BD05/PB03: with two skill groups, one court limit prioritizes those who have played less", () => {
  const first = randomUUID(), next = randomUUID();
  const people = Array.from({ length: 8 }, (_, n) => ({
    key: n.toString(16).repeat(64), label: "QA " + n, status: "ready", pick: null, played: n < 4 ? 2 : 0, pairedWith: null,
  }));
  const board = courtRotation.parse({
    title: "Bảng lượt QA", revision: 0, version: 1, canEdit: true, canRun: true, running: false,
    mode: "rotation", courts: ["Sân A", "Sân B"], simultaneous: 4, rounds: 2, people,
    grouping: {
      groups: { [first]: "Cùng trình", [next]: "Đón người mới" }, courts: { 1: first, 2: next },
      seats: Object.fromEntries(people.map((person, index) => [person.key, index < 4 ? first : next])),
    },
  });
  const picks = suggestRound(board);
  assert.deepEqual(Object.keys(picks).sort(), people.slice(4).map(person => person.key).sort());
  assert.ok(Object.values(picks).every(pick => pick.court === 2));
});

test("BD02/G06: a blocked pair loses its hold and a social pair can rotate independently", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  await db.exec("update sportmap.countries set session_locations_enabled=true,core_features_enabled=true where code='VN'");
  const [host, first, second, solo, connection, block] = Array.from({ length: 6 }, () => randomUUID());
  const game = "qa-social-pair";
  for (const actor of [host, first, second, solo]) await db.query("insert into auth.users(id) values($1)", [actor]);
  for (const actor of [first, second]) {
    await db.query("insert into sportmap.player_profiles(user_id,city_id,display_name) values($1,'ho-chi-minh-city','Bạn chơi QA')", [actor]);
  }
  await db.transaction(async tx => {
    await tx.query(`insert into sportmap.games(id,sport_id,venue_id,host_user_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,sport_domain,brief)
      values($1,'badminton','sample-thao-dien',$2,'Đôi xoay QA','Social doubles QA',now()+interval '30 minutes',2,'all',0,'open',$3,$4)`,
    [game, host, '{"version":1,"sportId":"badminton","disciplineId":"badminton","formatId":"doubles","requirement":"any","metrics":{},"context":{}}',
      JSON.stringify({ badminton: defaultBadmintonPlan("doubles") })]);
    await tx.query("insert into sportmap.session_capacity values($1,4,4,true,sha256('social qa'))", [game]);
    await tx.query("insert into sportmap.participations(game_id,player_id,status) values($1,$2,'confirmed')", [game, solo]);
  });
  await db.query(`insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status)
    values($1,$2,$3,'badminton','accepted'),($4,$5,$3,'tennis','pending')`, [connection, first, second, block, host]);
  const as = (actor, call, args = []) => db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query("select " + call + " as result", args)).rows[0].result;
  });
  const change = (actor, operation, key) => as(actor, "public.sportmap_change_game_pair($1,0,$2,$3)", [game, operation, key]);
  const open = async () => (await db.query("select open_slots from sportmap.games where id=$1", [game])).rows[0].open_slots;
  const consent = async () => {
    assert.equal(await change(first, "invite", connection), "invited");
    const [{ id }] = (await db.query("select id from sportmap.game_pair_requests where game_id=$1 and status='invited'", [game])).rows;
    assert.equal(await change(second, "accept", id), "pending");
    return id;
  };
  const offered = await consent();
  assert.equal(await change(host, "queue", offered), "offered");
  assert.equal(await change(first, "confirm", offered), "pair_confirmed_waiting");
  assert.equal(await open(), 0);
  assert.equal(await as(second, "public.sportmap_answer_player_invite($1,'blocked')", [block]), "saved");
  assert.equal(await as(first, "(select count(*)::int from public.sportmap_pair_contacts($1))", [game]), 0);
  assert.equal(await as(first, "(select count(*)::int from public.sportmap_my_game_pairs_v3())"), 0);
  assert.equal(await change(second, "confirm", offered), "unavailable");
  assert.equal(await change(second, "confirm", offered), "unavailable");
  assert.equal(await open(), 2);
  assert.equal((await db.query("select status from sportmap.game_pair_requests where id=$1", [offered])).rows[0].status, "expired");
  assert.equal(await change(first, "invite", connection), "unavailable");

  await db.query("delete from sportmap.player_invites where id=$1", [block]);
  const timedOut = await consent();
  assert.equal(await change(host, "queue", timedOut), "offered");
  await db.query("update sportmap.game_pair_requests set expires_at=now()-interval '1 second' where id=$1", [timedOut]);
  assert.equal(await change(first, "confirm", timedOut), "unavailable");
  assert.equal(await open(), 2);

  const actual = await consent();
  assert.equal(await change(host, "approve", actual), "approved");
  assert.equal(await open(), 0);
  const read = async () => courtRotation.parse(await as(host, "public.sportmap_court_rotation($1)", [game]));
  const rotation = await read();
  assert.equal(rotation.people.length, 4);
  assert.ok(rotation.people.every(person => person.pairedWith === null));
  const update = (version, operation, key = null, presence = null, picks = null) => as(host,
    "public.sportmap_update_court_rotation_v2($1,0,$2,$3,$4,$5,$6,$7,null)",
    [game, version, randomUUID(), operation, key, presence, picks === null ? null : JSON.stringify(picks)]);
  for (const [index, player] of rotation.people.entries()) {
    assert.equal(await update(index, "presence", player.key, "ready"), "saved");
  }
  const assigned = Object.fromEntries(rotation.people.map((player, index) => [player.key, { court: 1, side: index < 2 ? "a" : "b" }]));
  assert.equal(await update(4, "start", null, null, assigned), "saved");
  assert.equal(await open(), 0);
});

test("court suggestions use full teams when a partner rests or a winner list contains both sides", () => {
  const people = Array.from({length: 10}, (_, index) => ({
    key: String(index).repeat(64), label: "QA " + index, status: "ready", played: 0, pick: null, pairedWith: null,
  }));
  const athletes = people.slice(0,5).map(person => ({...person}));
  athletes[0].pairedWith = athletes[4].key;
  athletes[4].pairedWith = athletes[0].key;
  athletes[4].status = "rest";
  const board = {courts: ["Sân"], simultaneous: 4, mode: "rotation", people: athletes};
  const picks = suggestRound(board);
  assert.equal(Object.keys(picks).length,4);
  assert.ok(picks[athletes[0].key]);
  assert.equal(picks[athletes[4].key],undefined);
  for (const perSide of [1,3,5]) {
    const result = suggestRound({...board, playersPerSide:perSide, simultaneous:perSide*2,
      people:people.map(person => ({...person, pairedWith:person.key===people[0].key ? people[1].key : null})),
    });
    for (const side of ["a","b"]) assert.equal(Object.values(result).filter(pick => pick.side===side).length,perSide);
  }
  const retained = {
    [people[1].key]:{court:1,side:"a"},
    [people[3].key]:{court:1,side:"b"},
  };
  const mixed = suggestRound({...board,winnerStays:true,retained,people:people.slice(0,4)});
  assert.equal(Object.keys(mixed).length,4);
  assert.notEqual(mixed[people[1].key].side,mixed[people[3].key].side);
});
