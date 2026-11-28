import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";

test("pilot journeys measure enrolled accounts and require verified attendance for sharing and connections", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  const [host, sender, recipient, outsider, qa] = Array.from({ length: 5 }, () => randomUUID());
  const ids = [host, sender, recipient, outsider, qa];
  await db.query("insert into auth.users(id) select id from unnest($1::uuid[]) id", [ids]);
  await db.query("update auth.users set raw_app_meta_data = '{\"qa_run\":\"fixture\"}' where id = $1", [qa]);
  await db.query("insert into sportmap.player_profiles(user_id,city_id,visible) select id,'ho-chi-minh-city',true from unnest($1::uuid[]) id", [ids]);
  await db.query("insert into sportmap.pilot_player_enrolment select id,'VN' from unnest($1::uuid[]) id", [[sender, recipient, qa]]);
  const call = async (actor, expression, args = []) => {
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [actor]);
    await db.exec("set role authenticated");
    try { return (await db.query("select " + expression + " as value", args)).rows[0].value; }
    finally { await db.exec("reset role"); }
  };
  const search = (actor, games) => call(actor, "public.sportmap_record_pilot_search('VN',$1)", [games]);
  assert.equal(await search(sender, []), null);
  await db.exec("update sportmap.countries set pilot_journeys_enabled = true where code = 'VN'");
  assert.equal(await search(outsider, []), null);
  assert.equal(await search(qa, []), null);
  assert.ok(await search(sender, []));
  const game = "journey-real";
  await db.query(`
    insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
    values ($1,'badminton','sample-thao-dien','Kèo thử','Test game',now()+interval '1 day',2,'all',0,'open',$2)
  `, [game, host]);
  await db.query("insert into sportmap.pilot_game_classification values ($1,'real')", [game]);
  const journey = await search(sender, [game]);
  const step = (actor, id, operation) => call(actor, "public.sportmap_record_pilot_game_step('VN',$1,$2,$3)", [id, game, operation]);
  assert.equal(await step(recipient, journey, "open"), false);
  assert.equal(await step(sender, journey, "open"), true);
  assert.equal(await step(sender, journey, "request"), false);
  assert.equal(await step(recipient, null, "open"), true);
  assert.equal(await step(recipient, null, "open"), true);
  await db.query("insert into sportmap.participations(game_id,player_id,status) select $1,id,'pending' from unnest($2::uuid[]) id", [game, [sender, recipient]]);
  assert.equal(await step(sender, journey, "request"), true);
  assert.equal(await step(recipient, null, "request"), true);
  const invite = randomUUID();
  await db.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id) values ($1,$2,$3,'badminton')", [invite, sender, recipient]);
  assert.equal(await call(sender, "public.sportmap_answer_player_invite($1,'accepted')", [invite]), "unavailable");
  assert.equal(await call(recipient, "public.sportmap_answer_player_invite($1,'accepted')", [invite]), "saved");
  const { rows: [attempt] } = await db.query("select accepted_at from sportmap.pilot_connection_attempts where invite_id = $1", [invite]);
  assert.ok(attempt.accepted_at);
  await db.query(`
    update sportmap.pilot_connection_attempts set invited_at = now() - interval '42 days', accepted_at = now() - interval '41 days',
      week_start = date_trunc('week',(now() - interval '42 days') at time zone 'Asia/Ho_Chi_Minh')::date where invite_id = $1
  `, [invite]);
  await db.query("update sportmap.participations set status='confirmed' where game_id = $1", [game]);
  await db.query("update sportmap.games set starts_at=now()-interval '20 days',completed_at=now(),status='closed' where id = $1", [game]);
  await db.query("insert into sportmap.attendance(game_id,player_id,host_present,player_present) select $1,id,true,true from unnest($2::uuid[]) id", [game, [sender, recipient]]);

  await db.exec("set role sportmap_pilot_metrics_reader");
  const weeks = (fn, columns) => db.query(`
    select ${columns} from sportmap_metrics.${fn}('VN',
      date_trunc('week',(now()-interval '49 days') at time zone 'Asia/Ho_Chi_Minh')::date, 10)
  `).then(r => Object.keys(r.rows[0]).map(key => r.rows.reduce((sum,row) => sum + Number(row[key]),0)));
  assert.deepEqual(await weeks("weekly_connections", "invites, observed_for_seven_days, accepted_within_seven_days, played_together_within_thirty_days"), [1, 1, 1, 1]);
  // The recorded request happened after this attendance fixture's start.
  assert.deepEqual(await weeks("weekly_game_journeys", "searches, searches_with_results, searches_with_detail, searches_with_request, share_opens, share_requests, share_attended"), [2, 1, 1, 1, 1, 1, 0]);
  await assert.rejects(db.query("select * from sportmap.pilot_game_journeys"), /permission denied/);
  await db.exec("reset role");
  await db.query("update sportmap.games set starts_at=now() where id = $1", [game]);
  await db.exec("set role sportmap_pilot_metrics_reader");
  assert.deepEqual(await weeks("weekly_game_journeys", "share_attended"), [1]);
  await db.exec("reset role");
  await db.query("delete from sportmap.pilot_player_enrolment where user_id = $1", [recipient]);
  await db.exec("set role sportmap_pilot_metrics_reader");
  assert.deepEqual(await weeks("weekly_connections", "invites"), [0]);
  assert.deepEqual(await weeks("weekly_game_journeys", "share_opens"), [0]);
});

test("pilot fill time measures the first full set of confirmed real players on the published revision", async (t) => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  const [host, first, second, qa] = Array.from({ length: 4 }, () => randomUUID());
  await db.query("insert into auth.users(id) select id from unnest($1::uuid[]) id", [[host, first, second, qa]]);
  await db.query("update auth.users set raw_app_meta_data = '{\"qa_run\":\"fixture\"}' where id = $1", [qa]);
  const publish = (game, seats) => db.query(`
    insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
    values ($1,'badminton','sample-thao-dien','Kèo thử','Test game', now() + interval '2 days',$2,'all',0,'open',$3)
  `, [game, seats, host]);
  await publish("fill-before-opt-in", 1);
  await db.exec("update sportmap.countries set pilot_fill_time_enabled = true where code = 'VN'");
  await publish("fill-real", 2);
  await publish("fill-moved", 1);
  await publish("fill-unclassified", 1);
  await db.exec(`
    insert into sportmap.pilot_game_classification values ('fill-real','real'),('fill-moved','real'),('fill-before-opt-in','real');
    update sportmap.games set schedule_revision = schedule_revision + 1 where id = 'fill-moved';
    update sportmap.pilot_fill_samples set opened_at = now() - interval '20 minutes' where game_id = 'fill-real';
  `);
  const player = (game, id, state) => db.query(`
    insert into sportmap.participations (game_id,player_id,status,offer_expires_at)
    values ($1,$2,$3,case when $3 = 'offered' then now() + interval '15 minutes' end)
  `, [game, id, state]);
  await player("fill-real", first, "confirmed");
  await player("fill-real", qa, "confirmed");
  await player("fill-real", second, "offered");
  const fill = () => db.query("select filled_at from sportmap.pilot_fill_samples where game_id = 'fill-real'").then(r => r.rows[0].filled_at);
  assert.equal(await fill(), null);
  await db.query("update sportmap.participations set status = 'confirmed', offer_expires_at = null where game_id = 'fill-real' and player_id = $1", [second]);
  const filled = await fill();
  assert.ok(filled);
  await db.query("update sportmap.participations set status = 'confirmed' where game_id = 'fill-real' and player_id = $1", [second]);
  assert.deepEqual(await fill(), filled);
  await player("fill-moved", first, "confirmed");
  await player("fill-unclassified", first, "confirmed");
  await player("fill-before-opt-in", first, "confirmed");
  await db.exec("set role sportmap_pilot_metrics_reader");
  const metric = `
    select tracked_games, filled_games, median_minutes from sportmap_metrics.weekly_fill_time(
      'VN', date_trunc('week', (now() - interval '20 minutes') at time zone 'Asia/Ho_Chi_Minh')::date, 2
    )
  `;
  const { rows } = await db.query(metric);
  assert.equal(rows.reduce((sum, row) => sum + Number(row.tracked_games), 0), 2);
  assert.equal(rows.reduce((sum, row) => sum + Number(row.filled_games), 0), 1);
  assert.ok(rows[0].median_minutes >= 20 && rows[0].median_minutes < 21);
  await assert.rejects(db.query("select * from sportmap.pilot_fill_samples"), /permission denied/);
  await db.exec("reset role; set role authenticated");
  await assert.rejects(db.query(metric), /permission denied/);
});

test("pilot attendance counts only classified real participation with two-sided agreement", async (t) => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  const ids = Array.from({ length: 9 }, () => randomUUID());
  const [host, attended, absent, disputed, pending, qa, demo, qaHost, withdrawn] = ids;
  await db.query("insert into auth.users(id) select id from unnest($1::uuid[]) id", [ids]);
  await db.query("update auth.users set raw_app_meta_data = '{\"qa_run\":\"fixture\"}' where id in ($1,$2)", [qa, qaHost]);
  await db.query("insert into sportmap.player_profiles(user_id,city_id,is_demo) values ($1,'ho-chi-minh-city',true)", [demo]);
  await db.query(`
    insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id,completed_at)
    select id,'badminton','sample-thao-dien','Kèo thử','Test game',
      case when id = 'metric-before' then '2025-11-02T16:30:00Z'::timestamptz else '2025-11-02T17:30:00Z'::timestamptz end,
      0,'all',0,status,case when id = 'metric-qa-host' then $2::uuid else $1::uuid end,
      case when status = 'closed' then '2025-11-03T00:30:00Z'::timestamptz end
    from (values ('metric-before','closed'),('metric-real','closed'),('metric-demo','closed'),
      ('metric-qa','closed'),('metric-unknown','closed'),('metric-cancelled','cancelled'),
      ('metric-qa-host','closed'),('metric-draft','draft')) fixtures(id,status);
  `, [host, qaHost]);
  await db.exec(`
    insert into sportmap.pilot_game_classification values
      ('metric-before','real'),('metric-real','real'),('metric-demo','demo'),('metric-qa','qa'),
      ('metric-cancelled','real'),('metric-qa-host','real');
  `);
  await db.query(`
    insert into sportmap.participations(game_id,player_id,status)
    select 'metric-real',id,case when id=$2 then 'withdrawn' else 'confirmed' end
    from unnest($1::uuid[]) id;
  `, [[attended, absent, disputed, pending, qa, demo, withdrawn], withdrawn]);
  await db.query(`
    insert into sportmap.participations(game_id,player_id,status)
    select id,$1::uuid,'confirmed' from sportmap.games
    where id in ('metric-before','metric-demo','metric-qa','metric-unknown','metric-qa-host');
  `, [attended]);
  await db.exec(`
    insert into sportmap.attendance(game_id,player_id,host_present,player_present)
    select game_id,player_id,true,true from sportmap.participations
    where game_id in ('metric-before','metric-demo','metric-qa','metric-unknown','metric-qa-host');
  `);
  await db.query(`
    insert into sportmap.attendance(game_id,player_id,host_present,player_present)
    values ('metric-real',$1,true,true),('metric-real',$2,false,false),('metric-real',$3,true,false),
      ('metric-real',$4,true,true),('metric-real',$5,true,true),('metric-real',$6,true,true);
  `, [attended, absent, disputed, qa, demo, withdrawn]);
  const report = async (monday = "2025-10-27", weeks = 2) => (await db.query(
    "select to_jsonb(r) as value from sportmap_metrics.weekly_attendance('VN',$1,$2) r", [monday, weeks],
  )).rows.map(({ value }) => value);
  for (const role of ["anon", "authenticated", "sportmap_discovery_reader", "service_role"]) {
    await db.exec(`reset role; set role ${role};`);
    await assert.rejects(report(), /permission denied/);
  }
  await db.exec("reset role; set role sportmap_pilot_metrics_reader;");
  await assert.rejects(db.query("select * from sportmap.attendance"), /permission denied/);
  await assert.rejects(db.query("select * from auth.users"), /permission denied/);
  await assert.rejects(report("2025-10-28"), /ISO Monday/);
  await assert.rejects(report("2025-10-27", 13), /1 to 12 weeks/);
  const [sunday, monday] = await report();
  assert.deepEqual(sunday, {
    week_start: "2025-10-27", real_games: 1, demo_games: 0, qa_games: 0, unclassified_games: 0,
    excluded_real_games: 0, cancelled_games: 0, confirmed_slots: 1, attended: 1, absent: 0, unresolved: 0,
  });
  assert.deepEqual(monday, {
    week_start: "2025-11-03", real_games: 2, demo_games: 1, qa_games: 1, unclassified_games: 1,
    excluded_real_games: 1, cancelled_games: 1, confirmed_slots: 4, attended: 1, absent: 1, unresolved: 2,
  });
});

test("weekly slot conversion counts observed requests and matches confirmation within the same revision", async (t) => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  const ids = Array.from({ length: 7 }, () => randomUUID());
  const [host, qaHost, timely, late, changed, qa, demo] = ids;
  await db.query("insert into auth.users(id) select id from unnest($1::uuid[]) id", [ids]);
  await db.query("update auth.users set raw_app_meta_data = '{\"qa_run\":\"fixture\"}' where id in ($1,$2)", [qa, qaHost]);
  await db.query("insert into sportmap.player_profiles(user_id,city_id,is_demo) values ($1,'ho-chi-minh-city',true)", [demo]);
  await db.query(`
    insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
    select id,'badminton','sample-thao-dien','Kèo thử','Test game','2025-11-12T18:00Z',1,'all',0,status,
      case when id = 'conv-qa-host' then $2::uuid else $1::uuid end
    from (values ('conv-real','cancelled'),('conv-demo','open'),('conv-qa','open'),('conv-unclassified','open'),
      ('conv-qa-host','open'),('conv-draft','draft')) as fixtures(id,status)
  `, [host, qaHost]);
  await db.exec(`
    insert into sportmap.pilot_game_classification values
      ('conv-real','real'),('conv-demo','demo'),('conv-qa','qa'),('conv-qa-host','real'),('conv-draft','real');
  `);
  await db.query(`
    insert into sportmap.game_events(game_id,player_id,kind,schedule_revision,occurred_at)
    values
      ('conv-real',$1,'SlotRequested',0,'2025-11-02T16:30Z'),
      ('conv-real',$1,'PlayerJoined',0,'2025-11-02T18:00Z'),
      ('conv-real',$1,'PlayerJoined',0,'2025-11-03T18:00Z'),
      ('conv-real',$1,'SlotRequested',1,'2025-11-02T17:30Z'),
      ('conv-real',$1,'PlayerJoined',1,'2025-11-09T17:30Z'),
      ('conv-real',$2,'SlotRequested',0,'2025-11-02T17:30Z'),
      ('conv-real',$2,'PlayerJoined',0,'2025-11-09T17:31Z'),
      ('conv-real',$3,'PlayerJoined',0,'2025-11-02T17:29Z'),
      ('conv-real',$3,'SlotRequested',0,'2025-11-02T17:30Z'),
      ('conv-real',$3,'PlayerJoined',1,'2025-11-02T17:31Z'),
      ('conv-real',$4,'SlotRequested',0,'2025-11-02T17:30Z'),
      ('conv-real',$5,'SlotRequested',0,'2025-11-02T17:30Z'),
      ('conv-demo',$1,'SlotRequested',0,'2025-11-02T17:30Z'),
      ('conv-qa',$1,'SlotRequested',0,'2025-11-02T17:30Z'),
      ('conv-unclassified',$1,'SlotRequested',0,'2025-11-02T17:30Z'),
      ('conv-qa-host',$1,'SlotRequested',0,'2025-11-02T17:30Z'),
      ('conv-draft',$1,'SlotRequested',0,'2025-11-02T17:30Z'),
      ('conv-real',$1,'SlotRequested',2,now()-interval '1 minute'),
      ('conv-real',$1,'PlayerJoined',2,now()-interval '30 seconds')
  `, [timely, late, changed, qa, demo]);
  const [{ week }] = (await db.query(`
    select date_trunc('week', (now()-interval '1 minute') at time zone 'Asia/Ho_Chi_Minh')::date::text as week
  `)).rows;
  const report = async (monday = "2025-10-27", weeks = 2) => (await db.query(
    "select to_jsonb(r) as value from sportmap_metrics.weekly_slot_conversion('VN',$1,$2) r", [monday, weeks],
  )).rows.map(({ value }) => value);

  for (const role of ["anon", "authenticated", "sportmap_discovery_reader", "service_role"]) {
    await db.exec(`reset role; set role ${role}`);
    await assert.rejects(report(), /permission denied/);
  }
  await db.exec("reset role; set role sportmap_pilot_metrics_reader");
  await assert.rejects(db.query("select * from sportmap.game_events"), /permission denied/);
  await assert.rejects(report("2025-10-28"), /ISO Monday/);
  assert.deepEqual(await report(), [
    { week_start: "2025-10-27", requested: 1, observed_for_seven_days: 1, confirmed_within_seven_days: 1 },
    { week_start: "2025-11-03", requested: 3, observed_for_seven_days: 3, confirmed_within_seven_days: 1 },
  ]);
  assert.deepEqual(await report(week, 1), [
    { week_start: week, requested: 1, observed_for_seven_days: 0, confirmed_within_seven_days: 0 },
  ]);
});

test("return to play uses first verified attendance, a full observation window and only eligible games", async (t) => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  const ids = Array.from({ length: 10 }, () => randomUUID());
  const [host, qaHost, returned, late, veteran, disputed, recent, qa, demo, future] = ids;
  await db.query("insert into auth.users(id) select id from unnest($1::uuid[]) id", [ids]);
  await db.query("update auth.users set raw_app_meta_data = '{\"qa_run\":\"fixture\"}' where id in ($1,$2)", [qa, qaHost]);
  await db.query("insert into sportmap.player_profiles(user_id,city_id,is_demo) values ($1,'ho-chi-minh-city',true)", [demo]);
  const fixtures = [
    ["sunday", returned, "2025-11-02T16:45Z"],
    ["on-time", returned, "2025-12-02T16:45Z"],
    ["monday", late, "2025-11-02T17:30Z"],
    ["simultaneous", late, "2025-11-02T17:30Z"],
    ["too-late", late, "2025-12-02T17:31Z"],
    ["previous-cohort", veteran, "2025-10-25T17:30Z"],
    ["veteran-return", veteran, "2025-11-03T18:00Z"],
    ["first-valid", disputed, "2025-11-03T17:30Z"],
    ["disagreement", disputed, "2025-11-04T17:30Z", { present: false }],
    ["withdrawn", disputed, "2025-11-05T17:30Z", { participation: "withdrawn" }],
    ["demo-game", disputed, "2025-11-06T17:30Z", { category: "demo" }],
    ["qa-game", disputed, "2025-11-07T17:30Z", { category: "qa" }],
    ["unclassified", disputed, "2025-11-08T17:30Z", { category: null }],
    ["qa-host", disputed, "2025-11-09T17:30Z", { organizer: qaHost }],
    ["qa-player", qa, "2025-11-03T17:30Z"],
    ["demo-player", demo, "2025-11-03T17:30Z"],
    ["recent-first", recent, new Date(Date.now() - 48 * 3_600_000).toISOString()],
    ["recent-return", recent, new Date(Date.now() - 24 * 3_600_000).toISOString()],
    ["future-game", future, new Date(Date.now() + 3_600_000).toISOString()],
  ];
  for (const [id, player, starts, options = {}] of fixtures) {
    const { organizer = host, category = "real", present = true, participation = "confirmed" } = options;
    await db.query(`
      insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id,completed_at)
      values ($1,'badminton','sample-thao-dien','Kèo thử','Test game',$2,0,'all',0,'closed',$3,$2::timestamptz+interval '1 hour')
    `, ["ret-" + id, starts, organizer]);
    if (category) await db.query("insert into sportmap.pilot_game_classification values ($1,$2)", ["ret-" + id, category]);
    await db.query("insert into sportmap.participations(game_id,player_id,status) values ($1,$2,$3)", ["ret-" + id, player, participation]);
    await db.query("insert into sportmap.attendance(game_id,player_id,host_present,player_present) values ($1,$2,true,$3)",
      ["ret-" + id, player, present]);
  }
  const [{ week }] = (await db.query(`
    select date_trunc('week', starts_at at time zone 'Asia/Ho_Chi_Minh')::date::text as week
    from sportmap.games where id='ret-recent-first'
  `)).rows;
  const report = async (monday = "2025-10-27", weeks = 2) => (await db.query(
    "select to_jsonb(r) as value from sportmap_metrics.weekly_return_to_play('VN',$1,$2) r", [monday, weeks],
  )).rows.map(({ value }) => value);

  for (const role of ["anon", "authenticated", "sportmap_discovery_reader", "service_role"]) {
    await db.exec(`reset role; set role ${role}`);
    await assert.rejects(report(), /permission denied/);
  }
  await db.exec("reset role; set role sportmap_pilot_metrics_reader");
  await assert.rejects(db.query("select * from sportmap.attendance"), /permission denied/);
  await assert.rejects(report("2025-10-28"), /ISO Monday/);
  assert.deepEqual(await report(), [
    { week_start: "2025-10-27", first_time_players: 1, observed_for_thirty_days: 1, returned_within_thirty_days: 1 },
    { week_start: "2025-11-03", first_time_players: 2, observed_for_thirty_days: 2, returned_within_thirty_days: 0 },
  ]);
  const nextWeek = new Date(Date.parse(week) + 7 * 86_400_000).toISOString().slice(0, 10);
  assert.deepEqual(await report(week, 2), [
    { week_start: week, first_time_players: 1, observed_for_thirty_days: 0, returned_within_thirty_days: 0 },
    { week_start: nextWeek, first_time_players: 0, observed_for_thirty_days: 0, returned_within_thirty_days: 0 },
  ]);
});
