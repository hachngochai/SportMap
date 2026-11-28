import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { readSessionTemplate } from "../src/modules/games/session-template.ts";
import { signInDestination } from "../src/modules/auth/destination.ts";
import { presetAssessment, sessionGamePreset } from "../src/modules/games/session-presets.ts";

test("private templates preserve reusable settings across an upgrade and never inherit participation or booking", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db, { through: "20261119005200_v5_tennis_single_vacancy.sql" });
  await db.exec(`update sportmap.countries set session_locations_enabled=true,core_features_enabled=true where code='VN';
    update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true`);
  const [host, player] = [randomUUID(), randomUUID()];
  for (const actor of [host, player]) await db.query("insert into auth.users(id) values($1)", [actor]);
  const as = (actor, sql, args = [], role = "authenticated") => db.transaction(async tx => {
    await tx.exec("set local role " + role);
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query(sql, args)).rows;
  });
  const rpc = async (actor, name, ...params) => (await as(actor,
    `select public.${name}(${params.map((_, index) => "$" + (index + 1)).join(",")}) as value`, params))[0].value;
  const domain = { ...presetAssessment("tennis", sessionGamePreset("tennis", "fixed-pair")), requirement: "range",
    systemId: "usta.ntrp.entered", systemVersion: 1, source: "external-unverified", min: 3, max: 4 };
  const plan = { version: 1, mode: "fixed", courts: ["S1"], program: "match", recruitment: "open", shelter: "covered",
    lights: "available", balls: "host", feeParts: ["balls"], clubDescription: null,
    scoring: { version: 1, maxSets: 3, deuce: "no-ad", atSixAll: "tiebreak", finalSet: "set" } };
  const booked = { tennis: plan, cost: "shared", duration: 75, booking: "host-confirmed" };
  const capacity = { participantLimit: 4, simultaneous: 4, hostPlays: true };
  const [time] = (await db.query(`select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') as start,
    to_char((now()+interval '3 days') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') as later`)).rows;
  const create = (request, start, slots, brief, guests) => rpc(host, "sportmap_create_preset_session", request, "VN", "tennis",
    '{"kind":"catalog","venueId":"sample-tennis"}', start, slots, "all", "{}", "Sân có mái che", JSON.stringify(brief), null,
    JSON.stringify(domain), null, null, JSON.stringify(capacity), JSON.stringify(guests), "fixed-pair", 1, "Đối tập QA");
  const request = randomUUID();
  const source = "game-" + request;
  assert.equal(await create(request, time.start, 2, booked, [null]), "created");
  assert.equal(await rpc(player, "sportmap_request_slot", source, 0), "pending");
  assert.equal(await rpc(host, "sportmap_decide_slot", source, player, true, 0), "confirmed");

  await db.exec(await readFile(new URL("../../../supabase/migrations/20261119005300_v5_session_templates.sql", import.meta.url), "utf8"));
  const read = (actor, game, templateId) => rpc(actor, "sportmap_session_template", "VN", game, templateId);
  const raw = await read(host, source, null);
  assert.equal(await read(player, source, null), null);
  const reusable = readSessionTemplate(raw);
  assert.deepEqual(reusable.assessment, domain);
  assert.deepEqual(reusable.capacity, capacity);
  assert.deepEqual(reusable.brief, { tennis: plan, cost: "shared", duration: 75 });
  for (const reserved of ["startsAt", "scheduleRevision", "participations", "guests", "hostId", "groupId", "booking"])
    assert.equal(JSON.stringify(raw).includes('"' + reserved + '"'), false, reserved);
  assert.equal(await rpc(player, "sportmap_save_session_template", "VN", source), "forbidden");
  await assert.rejects(as(host, "select * from sportmap.session_templates"), { code: "42501" });
  await assert.rejects(as("", "select * from public.sportmap_my_session_templates('VN',null)", [], "anon"), { code: "42501" });
  assert.equal(await rpc(host, "sportmap_save_session_template", "VN", source), "saved");
  assert.equal(await rpc(host, "sportmap_save_session_template", "VN", source), "saved");
  const list = (actor, before = null) => as(actor, "select * from public.sportmap_my_session_templates('VN',$1)", [before]);
  const rows = await list(host);
  assert.equal(rows.length, 1);
  const [{ id }] = rows;
  assert.deepEqual(await list(host, id), []);
  assert.deepEqual(await list(player), []);
  assert.equal(await read(player, null, id), null);
  assert.equal(await rpc(player, "sportmap_remove_session_template", "VN", id), "removed");
  assert.equal((await list(host)).length, 1);
  assert.equal(await read(host, source, id), null);
  assert.equal(signInDestination("/games/new?copy=" + source), "/games/new?copy=" + source);
  assert.equal(signInDestination("/games/new?template=" + id), "/games/new?template=" + id);
  assert.equal(signInDestination("/games/new?template=9223372036854775808"), "/my-games");
  assert.equal(signInDestination("/games/new?copy=" + source + "&template=" + id), "/my-games");

  const another = randomUUID();
  assert.equal(await create(another, time.later, 3, reusable.brief, []), "created");
  const [fresh] = (await db.query(`select g.status,g.open_slots,g.schedule_revision,
    exists(select from sportmap.game_guest_seats s where s.game_id=g.id) guests,
    exists(select from sportmap.participations p where p.game_id=g.id) applicants,
    g.brief->>'booking' booking from sportmap.games g where g.id=$1`, ["game-" + another])).rows;
  assert.deepEqual(fresh, { status: "open", open_slots: 3, schedule_revision: 0, guests: false, applicants: false, booking: null });
  await db.query("update sportmap.games set title_vi='Đối tập sau cập nhật',host_user_id=$1 where id=$2", [player, source]);
  assert.equal(await read(host, source, null), null);
  assert.equal((await read(host, null, id)).title, "Đối tập QA");
  await db.exec("update sportmap.venues set is_public=false where id='sample-tennis'");
  assert.equal((await read(host, null, id)).location, null);
  assert.equal(await rpc(host, "sportmap_remove_session_template", "VN", id), "removed");
  assert.equal(await rpc(host, "sportmap_remove_session_template", "VN", id), "removed");
  assert.deepEqual(await list(host), []);
});
