import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeDatabase } from "./fixtures/db.mjs";
import { createAARealPostgres, restoreFixtureDatabase } from "./fixtures/aa-postgres-runtime.mjs";

test("G26: restore a synthetic PostGIS dump into a separate database cluster", { timeout: 120000 }, async t => {
  const source = await createAARealPostgres(t);
  const target = await createAARealPostgres(t);
  await initializeDatabase(source.engine);
  const host = randomUUID(), user = randomUUID();
  await source.engine.query("insert into auth.users(id) values($1),($2)", [host, user]);
  await source.engine.exec("update sportmap.countries set session_locations_enabled=true,session_email_enabled=true where code='VN'");
  await source.engine.query("insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id) values('restore-v5-guest','football','sample-binh-thanh','QA phục hồi','QA restore',now()+interval '1 day',3,'all',0,'open',$1)", [host]);
  await source.engine.query("select set_config('request.jwt.claim.sub',$1,false)", [host]);
  const seat = randomUUID();
  assert.equal((await source.engine.query("select public.sportmap_reserve_guest_seat('restore-v5-guest',0,$1,'Khách phục hồi',null) as status", [seat])).rows[0].status, "saved");
  assert.equal((await source.engine.query("select public.sportmap_save_session_template('VN','restore-v5-guest') as status")).rows[0].status, "saved");
  const [favorite] = (await source.engine.query("select id, title from public.sportmap_my_session_templates('VN',null)")).rows;
  assert.equal(favorite.title, "QA phục hồi");
  const template = "select public.sportmap_session_template('VN',null,$1) as data";
  const [savedTemplate] = (await source.engine.query(template, [favorite.id])).rows;
  await source.engine.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  await source.engine.exec("select public.sportmap_set_session_email_preference(true)");
  await source.engine.query("insert into sportmap.participations(game_id,player_id,status) values('restore-v5-guest',$1,'confirmed')", [user]);
  await source.engine.exec("update sportmap.games set open_slots=1 where id='restore-v5-guest'");

  await restoreFixtureDatabase(source,target);

  const verify = "select g.id,g.open_slots,g.host_user_id,s.id as guest,p.player_id,e.status as email,extensions.st_x(v.point) as lng from sportmap.games g join sportmap.venues v on v.id=g.venue_id join sportmap.game_guest_seats s on s.game_id=g.id join sportmap.participations p on p.game_id=g.id join sportmap.session_email_outbox e on e.game_id=g.id where g.id='restore-v5-guest'";
  const before = (await source.engine.query(verify)).rows;
  const after = (await target.engine.query(verify)).rows;
  assert.equal(after.length, 1);
  assert.deepEqual(after, before);
  assert.deepEqual(after[0].guest, seat);
  assert.equal((await target.engine.query("select has_table_privilege('authenticated','sportmap.session_email_outbox','SELECT') as exposed")).rows[0].exposed, false);
  assert.equal((await target.engine.query("select has_table_privilege('authenticated','sportmap.session_templates','SELECT') as exposed")).rows[0].exposed, false);
  await target.engine.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  assert.equal((await target.engine.query(template, [favorite.id])).rows[0].data, null);
  await target.engine.query("select set_config('request.jwt.claim.sub',$1,false)", [host]);
  assert.deepEqual((await target.engine.query(template, [favorite.id])).rows[0], savedTemplate);
  await target.engine.exec("update sportmap.countries set session_locations_enabled=false where code='VN'");
  assert.equal((await target.engine.query(template, [favorite.id])).rows[0].data, null);
  assert.equal((await target.engine.query("select count(*)::int as n from sportmap.session_templates")).rows[0].n, 1);
});
