import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { footballMatch, footballMatchFormats, matchTerms } from "../src/modules/groups/football-match.ts";

test("FB03/G11: football reps negotiate a documented revision with the same venue, time and fee", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db, { through: "20261119000900_v5_football_lineup.sql" });
  await db.exec("update sportmap.countries set core_features_enabled=true,sport_groups_enabled=true where code='VN'");
  const [host, opponent, other, outsider] = Array.from({ length: 4 }, () => randomUUID());
  await db.query("insert into auth.users(id) values($1),($2),($3),($4)", [host, opponent, other, outsider]);
  const ids = Array.from({ length: 3 }, () => randomUUID());
  const venues = ["sample-binh-thanh","sample-venue-ha-noi","sample-venue-da-nang"];
  const as = (actor, query, args = []) => db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query("select " + query + " as result", args)).rows[0].result;
  });
  for (const [index, actor] of [host, opponent, other].entries()) {
    assert.equal(await as(actor, "public.sportmap_create_sport_group('VN',$1,'team',$2,$3,'football',1,'19:00',7,null)",
      [ids[index], "Đội QA " + index, venues[index]]), "saved");
  }
  const teamCode = async id => (await db.query("select team_code from sportmap.sport_groups where id=$1", [id])).rows[0].team_code;
  const homeCode = await teamCode(ids[0]);
  const oppositeCode = await teamCode(ids[1]);
  const otherCode = await teamCode(ids[2]);
  const [dates] = (await db.query(`select
    to_char(date_trunc('hour',now() at time zone 'Asia/Ho_Chi_Minh')+interval '1 day','YYYY-MM-DD"T"HH24:MI') start,
    to_char(date_trunc('hour',now() at time zone 'Asia/Ho_Chi_Minh')+interval '25 hours','YYYY-MM-DD"T"HH24:MI') moved,
    to_char(date_trunc('hour',now() at time zone 'Asia/Ho_Chi_Minh')+interval '26 hours','YYYY-MM-DD"T"HH24:MI') adj`)).rows;
  const legacy = randomUUID();
  assert.equal(await as(host, "public.sportmap_send_team_invite('VN',$1,$2,$3,$4)", [legacy, ids[0], oppositeCode, dates.start]), "unavailable");
  // An older same-city invite survives the expand migration and still accepts its old contract.
  assert.equal(await as(opponent, "public.sportmap_create_sport_group('VN',$1,'team','Đội QA cùng tỉnh',$2,'football',1,'19:00',7,null)",
    [randomUUID(), venues[0]]), "saved");
  const [same] = (await db.query("select team_code from sportmap.sport_groups where name='Đội QA cùng tỉnh'")).rows;
  assert.equal(await as(host, "public.sportmap_send_team_invite('VN',$1,$2,$3,$4)", [legacy, ids[0], same.team_code, dates.start]), "saved");
  await db.exec(await readFile(new URL("../../../supabase/migrations/20261119001000_v5_football_matches.sql", import.meta.url), "utf8"));
  assert.equal(await as(opponent, "public.sportmap_answer_team_invite('VN',$1,'accepted')", [legacy]), "saved");
  await db.exec("update sportmap.countries set session_locations_enabled=true where code='VN'");

  const first = randomUUID();
  const initial = { venueId: null, formatId: "7v7", intensity: "friendly", duration: 60, fee: { cost: "unknown" } };
  assert.deepEqual((await db.query(`select f->>'id' as id from sportmap.sport_domain_catalog c
    cross join lateral jsonb_array_elements(c.definition#>'{disciplines,0,formats}') f where c.sport_id='football' and c.version=1`)).rows.map(r=>r.id),
    footballMatchFormats.map(f=>f.id));
  const send = (actor, who, key, code = oppositeCode, terms = initial, date = dates.moved) =>
    as(actor, "public.sportmap_propose_football_match('VN',$1,$2,$3,$4,$5)", [key, who, code, date, JSON.stringify(terms)]);
  const change = (actor, key, revision, operation, terms = null, date = null, request = randomUUID()) =>
    as(actor, "public.sportmap_update_football_match('VN',$1,$2,$3,$4,$5,$6)",
      [key, revision, request, operation, date, terms === null ? null : JSON.stringify(terms)]);
  const read = (actor, key = first) => as(actor, "public.sportmap_football_match('VN',$1)", [key]);
  assert.equal(await send(host, ids[0], randomUUID(), oppositeCode, { ...initial, formatId: "doubles" }), "invalid");
  assert.equal(await send(outsider, ids[0], first), "unavailable");
  assert.equal(await send(host, ids[0], first, homeCode), "unavailable");
  assert.equal(await send(host, ids[0], first), "saved");
  assert.equal(await send(host, ids[0], first), "saved");
  assert.equal(await send(host, ids[0], first, oppositeCode, { ...initial, duration: 75 }), "invalid");
  assert.equal(await read(outsider), null);
  assert.equal(footballMatch.parse(await read(opponent)).canAccept, false);
  assert.equal(await change(opponent, first, 0, "accepted"), "invalid");
  assert.equal(await change(host, first, 0, "accepted"), "unavailable");

  const next = matchTerms.parse({ ...initial, venueId: venues[1], formatId: "futsal", intensity: "moderate", fee: { cost: "estimate", amount: 80000, unit: "person" } });
  assert.equal(await change(opponent, first, 0, "revise", next, dates.moved), "saved");
  assert.equal(await change(host, first, 0, "accepted"), "stale");
  assert.equal(await as(opponent, "public.sportmap_answer_team_invite('VN',$1,'accepted')", [first]), "unavailable");
  const offer = footballMatch.parse(await read(host));
  assert.deepEqual({ revision: offer.revision, terms: offer.terms, canAccept: offer.canAccept },
    { revision: 1, terms: next, canAccept: true });
  const acceptance = randomUUID();
  assert.equal(await change(host, first, 1, "accepted", null, null, acceptance), "saved");
  assert.equal(await change(host, first, 1, "accepted", null, null, acceptance), "saved");
  assert.equal(footballMatch.parse(await read(host)).status, "accepted");
  assert.equal((await db.query("select accepted_by from sportmap.football_match_revisions where invite_id=$1 and revision=1", [first])).rows[0].accepted_by, host);

  const following = randomUUID();
  assert.equal(await send(host, ids[0], following, otherCode, next, dates.adj), "saved");
  assert.equal(await change(other, following, 0, "accepted"), "saved");
  const updated = { ...next, fee: { cost: "free" } };
  assert.equal(await change(host, first, 1, "revise", updated, dates.adj), "saved");
  assert.equal(await change(host, first, 1, "cancelled"), "stale");
  assert.equal(await change(opponent, first, 2, "accepted"), "full");
  assert.equal(await change(host, following, 0, "cancelled"), "saved");
  assert.equal(await change(opponent, first, 2, "accepted"), "saved");
  assert.equal(await change(opponent, first, 2, "cancelled"), "saved");
  assert.equal((await db.query("select count(*)::int n from sportmap.football_match_revisions where invite_id=$1", [first])).rows[0].n, 3);
  const [notice] = (await db.query("select count(*)::int n from sportmap.user_notifications where target_path=$1", ["/groups/matches/" + first])).rows;
  assert.equal(notice.n, 6);
  const visible = await as(host, "public.sportmap_my_sport_groups('VN')");
  assert.equal(visible[0].teamInvites.find(invite => invite.id === first).revision, 2);
  assert.equal(await change(outsider, first, 2, "cancelled"), "unavailable");
  await db.exec("update sportmap.countries set session_locations_enabled=false where code='VN'");
  assert.equal(await read(host), null);
  assert.equal((await db.query("select terms_revision,status from sportmap.sport_team_invites where id=$1", [first])).rows[0].status, "cancelled");
});
