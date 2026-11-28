import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PgDialect } from "drizzle-orm/pg-core";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { badmintonPlan, defaultBadmintonPlan, editableBadmintonPlan } from "../src/modules/games/badminton/plan.ts";
import { sessionPresets, presetAssessment, sessionPresetVersion } from "../src/modules/games/session-presets.ts";
import { discoverGamesQuery } from "../src/modules/map/discovery-query.ts";

test("BD01/BD03/BD04/BD06: store court capacity independently, retain sparse skill matching and revise an occupied session", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  await db.exec("update sportmap.countries set session_locations_enabled=true where code='VN'; update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true");
  const [host, player] = [randomUUID(), randomUUID()];
  await db.query("insert into auth.users(id) values($1),($2)", [host, player]);
  const as = (actor, statement, args, role = "authenticated") => db.transaction(async tx => {
    await tx.exec("set local role " + role);
    if (actor) await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query(statement, args)).rows;
  });
  const opinion = async (actor, expression, args) => (await as(actor, "select " + expression + " as result", args))[0].result;
  const presets = sessionPresets("badminton", false, true);
  assert.deepEqual(presets.map(preset => preset.id), ["doubles-social","singles-partner","drills","regular"]);
  const expectedPresets = presets.filter(preset => preset.destination === "game").map(preset => ({
    preset_id: preset.id, version: sessionPresetVersion, default_format: preset.formatId, default_purpose: preset.purpose,
  }));
  assert.deepEqual((await db.query("select preset_id,version,default_format,default_purpose from sportmap.session_preset_catalog where sport_id='badminton' order by preset_id")).rows,
    expectedPresets.sort((left,right) => left.preset_id.localeCompare(right.preset_id)));
  const base = defaultBadmintonPlan("doubles");
  const plan = { ...base, courts: ["Nhóm mới", "Nhóm TB"], hostGuides: true, partialAttendance: true, score: "bwf-3x15-v2", shuttleFee: "included" };
  for (const value of [plan, { ...plan, courts: ["S1","s1"] }, { ...plan, courts: [] }, { ...plan, score: "official" }, { ...plan, mode: "singles", event: "mixed" }]) {
    const stored = (await db.query("select sportmap.valid_badminton_plan($1::jsonb) as ok", [JSON.stringify(value)])).rows[0].ok;
    assert.equal(stored, badmintonPlan.safeParse(value).success);
  }
  const assessment = { ...presetAssessment("badminton", presets[0]), requirement: "range", systemId: "sportmap.badminton.community", systemVersion: 1, source: "self", min: 3, max: 5 };
  const time = (await db.query("select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') start")).rows[0].start;
  const request = randomUUID(), game = "game-" + request;
  const brief = { badminton: plan, duration: 90, cost: "estimate", amount: 60000, unit: "person" };
  const args = [request, "VN", "badminton", '{"kind":"catalog","venueId":"sample-thao-dien"}', time,
    9, "all", "{}", "", JSON.stringify(brief), null, JSON.stringify(assessment), null, null,
    '{"participantLimit":12,"simultaneous":8,"hostPlays":true}', "[null,null]", "doubles-social", 1, "Nhóm cầu lông QA hai sân"];
  const create = "public.sportmap_create_preset_session(" + args.map((_, index) => "$" + (index+1)).join(",") + ")";
  assert.equal(await opinion(host, create, args), "created");
  assert.equal(await opinion(host, create, args), "created");
  const [stored] = await db.query("select g.open_slots,c.participant_limit,c.simultaneous,g.brief from sportmap.games g join sportmap.session_capacity c on c.game_id=g.id where g.id=$1", [game]).then(r => r.rows);
  assert.deepEqual(stored, { open_slots: 9, participant_limit: 12, simultaneous: 8, brief });
  const where = { mode: "bounds", bounds: { west: 101.8, south: 7.8, east: 116, north: 23.5 } };
  const search = async value => {
    const query = new PgDialect().sqlToQuery(discoverGamesQuery("VN", {
      area: where, sportId: "badminton", query: "nhóm cầu lông qa",
      criteria: { version: 2, sportId: "badminton", formatIds: ["doubles"],
        level: { systemId: "sportmap.badminton.community", systemVersion: 1, source: "self", min: value, max: value } },
    }, new Date(), undefined, true, true));
    return as(null, query.sql, query.params, "sportmap_discovery_reader");
  };
  const [found] = await search(4);
  assert.equal(found.game.id, game);
  assert.deepEqual(found.game.brief.badminton, plan);
  assert.deepEqual(await search(6), []);
  assert.equal(await opinion(player, "public.sportmap_request_slot_v2($1,0,null)", [game]), "pending");
  assert.equal(await opinion(host, "public.sportmap_decide_slot($1,$2,true,0)", [game,player]), "confirmed");
  assert.equal(await opinion(player, "public.sportmap_editable_badminton_plan($1)", [game]), null);
  assert.equal(editableBadmintonPlan.parse(await opinion(host, "public.sportmap_editable_badminton_plan($1)", [game])).simultaneous, 8);
  const reduced = { ...plan, courts: ["Nhóm TB"], shuttleFee: "separate" };
  const update = "public.sportmap_change_badminton_plan($1,$2,$3,$4,$5)";
  assert.equal(await opinion(host, update, [game,0,randomUUID(),JSON.stringify(reduced),8]), "invalid");
  const requestId = randomUUID();
  assert.equal(await opinion(host, update, [game,0,requestId,JSON.stringify(reduced),4]), "rescheduled");
  assert.equal(await opinion(host, update, [game,0,requestId,JSON.stringify(reduced),4]), "rescheduled");
  assert.equal(await opinion(host, update, [game,0,randomUUID(),JSON.stringify(plan),8]), "stale");
  await assert.rejects(opinion(host, "public.sportmap_update_session_capacity($1,1,$2,$3)",
    [game,randomUUID(),'{"participantLimit":12,"simultaneous":8,"hostPlays":true}']), /Badminton court capacity/);
  const [changed] = (await db.query("select schedule_revision,g.brief,h.brief previous,c.simultaneous,p.status from sportmap.games g join sportmap.game_schedule_history h on h.game_id=g.id join sportmap.session_capacity c on c.game_id=g.id join sportmap.participations p on p.game_id=g.id where g.id=$1", [game])).rows;
  assert.deepEqual(changed, { schedule_revision: 1, brief: { ...brief, badminton: reduced }, previous: brief, simultaneous: 4, status: "needs_reconfirmation" });
});
