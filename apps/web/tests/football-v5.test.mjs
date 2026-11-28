import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { sessionPresets, presetAssessment, sessionPresetVersion } from "../src/modules/games/session-presets.ts";
import { discoverGamesQuery } from "../src/modules/map/discovery-query.ts";
import { PgDialect } from "drizzle-orm/pg-core";
import { footballLineup, suggestFootballLineup } from "../src/modules/games/football/lineup.ts";
import { searchMatchKind } from "../src/modules/games/search-criteria.ts";

test("FB01/FB02/FB05/FB06: futsal quotas, private lineup, consent to move and goalkeeper replacement", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db, { through: "20261119004900" });
  await db.exec("update sportmap.countries set session_locations_enabled=true where code='VN'; update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true;");
  const [host, player, outsider] = Array.from({ length: 3 }, () => randomUUID());
  await db.query("insert into auth.users(id) values($1),($2),($3)", [host, player, outsider]);
  const templates = sessionPresets("football", true, true);
  const createTemplates = templates.filter(preset => preset.destination === "game");
  assert.deepEqual(templates.map(preset => preset.id), ["recruit", "opponent", "internal", "regular"]);
  assert.deepEqual((await db.query("select preset_id,version,default_format,default_purpose from sportmap.session_preset_catalog where sport_id='football' order by preset_id")).rows,
    [...createTemplates].sort((a, b) => a.id.localeCompare(b.id)).map(row => ({
      preset_id: row.id, version: sessionPresetVersion, default_format: row.formatId, default_purpose: row.purpose,
    })));
  const data = { ...presetAssessment("football", createTemplates[0]), formatId: "futsal" };
  const date = (await db.query("select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') as value")).rows[0].value;
  const who = (identity, sql, params, role = "authenticated") => db.transaction(async tx => {
    await tx.exec("set local role " + role);
    if (identity) await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [identity]);
    return (await tx.query(sql, params)).rows;
  });
  const request = randomUUID(), title = "Futsal QA · cần thủ môn và hai cầu thủ sân";
  const values = [request, "VN", "football", '{"kind":"catalog","venueId":"sample-binh-thanh"}', date,
    3, "all", "{}", "", "{}", null, JSON.stringify(data), 1, 2, '{"participantLimit":5,"simultaneous":2,"hostPlays":true}',
    "[]", "recruit", 1, title];
  const sql = "select public.sportmap_create_preset_session(" + values.map((_, n) => "$" + (n + 1)).join(",") + ") as value";
  assert.equal((await who(host, sql, [...values.slice(0, -1), "Liên hệ @example"] ))[0].value, "invalid_preset");
  assert.equal((await who(host, sql, values))[0].value, "created");
  assert.equal((await who(host, sql, values))[0].value, "created");
  const area = { mode: "bounds", bounds: { west: 101.8, south: 7.8, east: 116, north: 23.5 } };
  const criteria = (format, position) => ({ version: 2, sportId: "football", formatIds: [format],
    ...(position ? { context: { position } } : {}) });
  const find = async (format, position, { waitlistOnly, v5 = true, titleOnly = false } = {}) => {
    const query = new PgDialect().sqlToQuery(discoverGamesQuery("VN", {
      area, sportId: "football", query: titleOnly ? title : "futsal qa", waitlistOnly,
      criteria: criteria(format, position),
    }, new Date(), undefined, true, v5, true));
    return who(null, query.sql, query.params, "sportmap_discovery_reader");
  };
  const [result] = await find("futsal");
  assert.equal(result.game.title.vi, title);
  assert.equal(result.game.assessment.formatId, "futsal");
  assert.deepEqual(result.game.positions, { goalkeeper: { total: 1, open: 1 }, outfield: { total: 2, open: 2 } });
  assert.deepEqual(await find("5v5"), []);
  const game = "game-" + request;
  await db.exec(`insert into sportmap.games (id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,
    goalkeeper_slots,outfield_slots,sport_domain)
    select 'qa-futsal-outfield-'||n,'football','sample-binh-thanh','Futsal QA sân bên cạnh','Futsal QA',
      now()+n*interval '1 minute',2,'all',0,'open',0,2,
      '{"version":1,"sportId":"football","disciplineId":"football","formatId":"futsal","requirement":"any","metrics":{},"context":{}}'
    from generate_series(1,55)n;`);
  assert.deepEqual((await find("futsal", "goalkeeper")).map(row => row.game.id), [game]);
  assert.equal(searchMatchKind(result.game, criteria("futsal", "goalkeeper")), "matched");
  assert.deepEqual(await find("futsal", "goalkeeper", { v5: false }), []);
  assert.equal((await who(player, "select public.sportmap_request_slot_v2($1,0,'goalkeeper') as value", [game]))[0].value, "pending");
  assert.equal((await who(host, "select public.sportmap_decide_slot($1,$2,true,0) as value", [game, player]))[0].value, "confirmed");
  const [position] = await who(null, "select sportmap.public_position_capacity($1) as value", [game], "sportmap_discovery_reader");
  assert.deepEqual(position.value, { goalkeeper: { total: 1, open: 0 }, outfield: { total: 2, open: 2 } });
  assert.deepEqual(await find("futsal", "goalkeeper"), []);
  const [remaining] = await find("futsal", "outfield", { titleOnly: true });
  assert.deepEqual(remaining.game.positions, position.value);
  assert.equal(searchMatchKind(remaining.game, criteria("futsal", "goalkeeper")), null);
  assert.equal(searchMatchKind(remaining.game, criteria("futsal", "outfield")), "matched");
  await db.exec("delete from sportmap.games where id like 'qa-futsal-outfield-%'");
  const readLineup = async actor => (await who(actor, "select public.sportmap_football_lineup($1) as value", [game]))[0].value;
  assert.equal(await readLineup(outsider), null);
  await assert.rejects(who(null, "select public.sportmap_football_lineup($1)", [game], "anon"), /permission denied/);
  assert.equal((await who(host, "select public.sportmap_reserve_guest_seat($1,0,$2,'Private guest','outfield') as value", [game, randomUUID()]))[0].value, "saved");
  const sheet = footballLineup.parse(await readLineup(host));
  assert.equal(sheet.canEdit, true);
  assert.equal(sheet.sideSize, 5);
  assert.equal(sheet.simultaneous, 2);
  assert.equal(sheet.seats.length, 3);
  const suggests = suggestFootballLineup(sheet, {});
  assert.deepEqual(Object.values(suggests).sort(), ["a","b","reserve"]);
  const rosterClick = randomUUID();
  const save = async (actor, assignments, key = randomUUID(), version = 0) =>
    (await who(actor, "select public.sportmap_save_football_lineup($1,0,$2,$3,$4) as value",
      [game, version, key, JSON.stringify(assignments)]))[0].value;
  assert.equal(await save(player, suggests), "forbidden");
  assert.equal(await save(host, Object.fromEntries(sheet.seats.map(seat => [seat.key, "a"]))), "invalid");
  assert.equal(await save(host, { ["a".repeat(64)]: "reserve" }), "invalid");
  const [before] = (await db.query("select open_slots from sportmap.games where id=$1", [game])).rows;
  assert.equal(await save(host, suggests, rosterClick), "saved");
  assert.equal(await save(host, suggests, rosterClick), "saved");
  assert.equal(await save(host, suggests), "stale");
  const member = footballLineup.parse(await readLineup(player));
  assert.equal(member.version, 1);
  assert.equal(member.canEdit, false);
  assert.ok(member.seats.some(seat => seat.player === "Khách"));
  assert.ok(member.seats.every(seat => seat.player !== "Private guest"));
  assert.equal(member.seats.filter(seat => seat.self).length, 1);
  assert.deepEqual((await db.query("select open_slots from sportmap.games where id=$1", [game])).rows[0], before);

  await db.exec(await readFile(new URL("../../../supabase/migrations/20261119004900_v5_football_side_moves.sql", import.meta.url), "utf8"));
  const [own] = member.seats.filter(seat => seat.self);
  const updatedSheet = footballLineup.parse(await readLineup(host));
  assert.equal(updatedSheet.version, 1);
  assert.deepEqual(updatedSheet.moveKeys, [own.key]);
  assert.deepEqual(updatedSheet.seats.map(seat => seat.side), sheet.seats.map(seat => suggests[seat.key]));
  assert.equal(await save(host, { ...suggests, [own.key]: "reserve" }, randomUUID(), 1), "consent");

  const move = async (actor, key, operation, version = null, seat = null, destination = null) => (await who(actor,
    "select public.sportmap_manage_football_side($1,0,$2,$3,$4,$5,$6) as value", [game, key, operation, version, seat, destination]))[0].value;
  const decide = async (key, operation, version = 1) => {
    assert.equal(await move(host, key, "offer", version, own.key, "reserve"), "offered");
    assert.equal(await move(host, key, "offer", version, own.key, "reserve"), "offered");
    assert.equal(await move(host, key, "accept"), "forbidden");
    assert.equal(await move(outsider, key, "accept"), "forbidden");
    const waiting = footballLineup.parse(await readLineup(player));
    assert.equal(waiting.version, version);
    assert.equal(waiting.seats.find(seat => seat.self).side, own.side);
    assert.deepEqual(waiting.moves, [{ id: key, seatKey: own.key, incoming: true, from: own.side, to: "reserve" }]);
    assert.equal(await move(player, key, operation), operation === "accept" ? "accepted" : "declined");
  };
  await decide(randomUUID(), "decline");
  assert.equal(footballLineup.parse(await readLineup(player)).seats.find(seat => seat.self).side, own.side);
  const accepted = randomUUID();
  await decide(accepted, "accept");
  assert.equal(await move(player, accepted, "accept"), "accepted");
  const moved = footballLineup.parse(await readLineup(player));
  assert.equal(moved.version, 2);
  assert.equal(moved.seats.find(seat => seat.self).side, "reserve");
  assert.deepEqual(moved.moves, []);
  assert.equal((await db.query("select count(*)::int count from sportmap.user_notifications where dedup_key like $1",
    ["football-side:" + accepted + ":%"])).rows[0].count, 2);
  assert.deepEqual((await db.query("select open_slots from sportmap.games where id=$1", [game])).rows[0], before);

  const obsolete = randomUUID();
  assert.equal(await move(host, obsolete, "offer", 2, own.key, own.side), "offered");
  assert.equal((await who(player, "select public.sportmap_withdraw_slot($1,0) as value", [game]))[0].value, "withdrawn");
  assert.equal(await move(player, obsolete, "accept"), "stale");
  assert.equal(await readLineup(player), null);
  assert.equal((await who(outsider, "select public.sportmap_request_slot_v2($1,0,'goalkeeper') as value", [game]))[0].value, "pending");
  assert.equal((await who(host, "select public.sportmap_decide_slot($1,$2,true,0) as value", [game, outsider]))[0].value, "confirmed");
  assert.deepEqual((await db.query("select open_slots from sportmap.games where id=$1", [game])).rows[0], before);
  assert.equal((await who(host, "select public.sportmap_reserve_guest_seat($1,0,$2,'Another guest','outfield') as value", [game, randomUUID()]))[0].value, "saved");
  const [full] = await find("futsal", "outfield", { waitlistOnly: true });
  assert.equal(full.game.id, game);
  assert.equal(searchMatchKind(full.game, criteria("futsal", "outfield"), true), "matched");
  assert.deepEqual(await find("futsal", "outfield"), []);
  assert.equal((await who(host, "select public.sportmap_cancel_game($1,'weather') as value", [game]))[0].value, "cancelled");
  assert.equal(await readLineup(outsider), null);
  assert.deepEqual(await find("futsal"), []);
});
