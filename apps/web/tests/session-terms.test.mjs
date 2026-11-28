import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { sessionTerms } from "../src/modules/games/session-terms.ts";

test("G09/G10: fees trigger a durable revision; text edits preserve confirmed seats and emit no notice", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  await db.exec("update sportmap.countries set session_locations_enabled=true where code='VN'");
  const [host, player, waiting] = [randomUUID(), randomUUID(), randomUUID()];
  const game = "qa-terms-edit";
  await db.query("insert into auth.users(id) values($1),($2),($3)", [host, player, waiting]);
  await db.query("insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id,brief) values($1,'running','sample-running','Chạy duong bằng','Road run',now()+interval '1 day',1,'all',0,'open',$2,'{\"cost\":\"free\",\"distance_km\":5}')", [game, host]);
  await db.query("insert into sportmap.participations(game_id,player_id,status) values($1,$2,'confirmed'),($1,$3,'waitlisted')", [game, player, waiting]);
  const as = (actor, statement, params) => db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query(statement, params)).rows[0].outcome;
  });
  const read = who => as(who, "select public.sportmap_session_terms($1) as outcome", [game]);
  const context = who => as(who, "select public.sportmap_game_view_context_v5($1,false) as outcome", [game]);
  const slot = who => as(who, "select status as outcome from public.sportmap_my_slots() where game_id=$1", [game]);
  const first = await read(host);
  assert.equal(first.revision, 0);
  assert.equal(sessionTerms.safeParse(first.terms).success, true);
  assert.equal(await read(player), null);
  assert.equal((await context(host)).mySlot, null);
  assert.equal((await context(player)).mySlot, "confirmed");
  assert.equal((await context(waiting)).mySlot, "waitlisted");
  const publicContext = await as(player, "select public.sportmap_game_view_context($1,false) as outcome", [game]);
  assert.equal(Object.hasOwn(publicContext, "mySlot"), false);
  const permissions = (await db.query(`select
    has_function_privilege('anon','public.sportmap_game_view_context_v5(text,boolean)','execute') as anon,
    has_function_privilege('sportmap_discovery_reader','public.sportmap_game_view_context_v5(text,boolean)','execute') as reader`)).rows[0];
  assert.deepEqual(permissions, { anon: false, reader: false });

  const save = (who, snapshot, terms, id = randomUUID()) => as(who,
    "select public.sportmap_update_session_terms($1,$2,$3,$4,$5) as outcome",
    [game, snapshot.revision, id, JSON.stringify(snapshot.terms), JSON.stringify(terms)]);
  const typo = { ...first.terms, title: "Chạy đường bằng" };
  assert.equal(await save(player, first, typo), "forbidden");
  const click = randomUUID();
  assert.equal(await save(host, first, typo, click), "corrected");
  assert.equal(await save(host, first, typo, click), "corrected");
  const second = await read(host);
  assert.equal(second.revision, 0);
  assert.equal(await save(host, first, { ...typo, description: "Tập nhẹ" }), "stale");
  assert.equal(await slot(player), "confirmed");
  assert.equal((await db.query("select count(*)::int n from sportmap.game_events where kind='GameRescheduled' and game_id=$1", [game])).rows[0].n, 0);
  assert.equal(await save(host, second, { ...typo, fee: { cost: "estimate", amount: 50000 } }), "invalid");
  const price = { ...typo, fee: { cost: "estimate", amount: 50000, unit: "person" } };
  const priceClick = randomUUID();
  assert.equal(await save(host, second, price, priceClick), "rescheduled");
  assert.equal(await save(host, second, price, priceClick), "rescheduled");
  const latest = await read(host);
  assert.equal(latest.revision, 1);
  assert.deepEqual(latest.terms.fee, price.fee);
  assert.equal((await context(player)).mySlot, "needs_reconfirmation");
  assert.equal(await slot(player), "needs_reconfirmation");
  assert.equal((await context(waiting)).mySlot, "schedule_changed");
  assert.equal(await slot(waiting), "schedule_changed");
  assert.deepEqual((await db.query("select brief from sportmap.game_schedule_history where game_id=$1 and revision=0", [game])).rows[0].brief,
    { cost: "free", distance_km: 5 });
  assert.deepEqual((await db.query("select brief from sportmap.games where id=$1", [game])).rows[0].brief, { ...price.fee, distance_km: 5 });
  assert.equal((await db.query("select count(*)::int n from sportmap.game_events e join sportmap.game_inbox i on i.event_id=e.id where e.kind='GameRescheduled' and e.game_id=$1 and i.recipient_id=$2", [game, player])).rows[0].n, 1);
  await db.query("update sportmap.participations set offer_expires_at=now()-interval '1 second' where game_id=$1 and player_id=$2", [game, player]);
  assert.equal((await context(player)).mySlot, "expired");
  assert.equal(await slot(player), "expired");
  await db.exec("update sportmap.countries set session_locations_enabled=false where code='VN'");
  assert.equal((await context(waiting)).mySlot, null);
  assert.equal(await slot(waiting), "schedule_changed");
});
