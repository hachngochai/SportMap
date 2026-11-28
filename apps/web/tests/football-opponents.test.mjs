import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";

test("FB03: filter opponent posts by playing area, format and intensity before pagination", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  await db.exec("update sportmap.countries set core_features_enabled=true,session_locations_enabled=true where code='VN'");
  const [host, reader] = [randomUUID(), randomUUID()];
  await db.query("insert into auth.users(id) values($1),($2)", [host, reader]);
  const as = (actor, statement, args = []) => db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query(statement, args)).rows[0].result;
  });
  const exact = randomUUID(), legacy = randomUUID();
  const post = async (id, format, intensity) => as(host,
    "select public.sportmap_create_football_opponent_intent($1,'ha-noi','Đội QA muốn giao hữu cuối tuần','weekend',$2,$3) result",
    [id, format, intensity]);
  assert.equal(await post(exact, "doubles", "competitive"), "invalid");
  assert.equal(await post(exact, "futsal", "moderate"), "saved");
  assert.equal(await post(exact, "futsal", "moderate"), "saved");
  assert.equal(await post(exact, "7v7", "moderate"), "unavailable");
  assert.equal(await as(host,
    "select public.sportmap_create_play_intent_v2($1,'football','ha-noi','Lời rủ V4','weekend','opponent') result", [legacy]), "saved");
  await db.query(`insert into sportmap.play_intents
    (id,host_id,sport_id,city_id,description,preferred_time,purpose,opponent_format,opponent_intensity,created_at)
    select gen_random_uuid(),$1,'football','ho-chi-minh-city','Đối ngoài khu vực','weekend','opponent','futsal','competitive',now()+make_interval(secs => n)
    from generate_series(1,25) n`, [host]);
  const list = (city, format, intensity, cursor = null) => as(reader,
    "select public.sportmap_play_intents_page_v3('VN',$1,'football',false,$2,'opponent',$3,$4) result",
    [city, cursor, format, intensity]);
  const [match] = (await list("ha-noi", "futsal", "moderate")).intents;
  assert.equal(match.id, exact);
  assert.equal(match.opponent_intensity, "moderate");
  assert.deepEqual((await list("ha-noi", "futsal", "competitive")).intents, []);
  assert.deepEqual((await list("ha-noi", null, null)).intents.map(row => row.id).sort(), [exact, legacy].sort());
  const first = await list(null, "futsal", "competitive");
  assert.equal(first.intents.length, 20);
  const second = await list(null, "futsal", "competitive", first.older);
  assert.equal(second.intents.length, 5);
  assert.ok(second.intents.every(row => !first.intents.some(prior => prior.id === row.id)));
  await db.exec("update sportmap.countries set session_locations_enabled=false where code='VN'");
  assert.deepEqual((await list("ha-noi", "futsal", "moderate")).intents, []);
  assert.ok((await as(reader,
    "select public.sportmap_play_intents_page_v2('VN','ha-noi','football',false,null,'opponent') result")).intents.some(row => row.id === legacy));
});
